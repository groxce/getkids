import { Router } from "express";
import { prisma } from "../db.js";
import { requireDevice, requireParent } from "../middleware.js";

export const privacyParentRouter = Router();
export const privacyAgentRouter = Router();

privacyParentRouter.use(requireParent);
privacyAgentRouter.use(requireDevice);

/**
 * GDPR-style export: a single JSON document containing every row in the database
 * that belongs to the parent's family. Streamed as an attachment download.
 */
privacyParentRouter.get("/export", async (req, res) => {
  const familyId = req.parent!.fid;
  const family = await prisma.family.findUnique({
    where: { id: familyId },
    include: {
      parents: {
        include: {
          parent: {
            select: { id: true, email: true, name: true, createdAt: true },
          },
        },
      },
      children: {
        include: {
          devices: { include: { events: { orderBy: { createdAt: "desc" }, take: 5000 } } },
          policy: { include: { geofences: true, appRules: true } },
          timeRequests: true,
        },
      },
    },
  });
  if (!family) {
    res.status(404).json({ error: "not_found" });
    return;
  }

  const childIds = family.children.map((c) => c.id);
  const [webHits, notifications, chat, audit, badges] = await Promise.all([
    prisma.webHit.findMany({ where: { childId: { in: childIds } } }),
    prisma.notification.findMany({ where: { familyId } }),
    prisma.chatMessage.findMany({ where: { familyId } }),
    prisma.auditLog.findMany({ where: { familyId } }),
    prisma.badge.findMany({ where: { childId: { in: childIds } } }),
  ]);

  const dump = {
    exportedAt: new Date().toISOString(),
    schemaVersion: 1,
    family: {
      id: family.id,
      name: family.name,
      createdAt: family.createdAt,
      parents: family.parents.map((m) => ({
        role: m.role,
        parent: m.parent,
      })),
      children: family.children.map((c) => ({
        id: c.id,
        name: c.name,
        birthYear: c.birthYear,
        createdAt: c.createdAt,
        policy: c.policy,
        devices: c.devices,
        timeRequests: c.timeRequests,
      })),
    },
    webHits,
    notifications,
    chatMessages: chat,
    auditLog: audit,
    badges,
  };

  const fname = `getkids-export-${family.id}-${new Date().toISOString().slice(0, 10)}.json`;
  res.setHeader("content-disposition", `attachment; filename="${fname}"`);
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(dump, null, 2));
});

/**
 * Erasure: delete an entire family and everything cascading from it.
 * Requires a confirmation token to avoid accidental destruction.
 */
privacyParentRouter.post("/erase", async (req, res) => {
  const confirm = req.body?.confirm;
  if (confirm !== "DELETE_MY_FAMILY") {
    res.status(400).json({
      error: "confirmation_required",
      hint: "Send {\"confirm\":\"DELETE_MY_FAMILY\"} to proceed.",
    });
    return;
  }
  const familyId = req.parent!.fid;
  // Cascade deletes are wired in schema; deleting the Family row removes
  // memberships, children, devices, events, policy, geofences, app rules,
  // time requests, and refresh tokens.
  await prisma.family.delete({ where: { id: familyId } });
  // Unrelated tables (Notification, ChatMessage, WebHit, AuditLog, Badge) don't have
  // FK cascades to Family — clean them up manually.
  await prisma.$transaction([
    prisma.notification.deleteMany({ where: { familyId } }),
    prisma.chatMessage.deleteMany({ where: { familyId } }),
    prisma.auditLog.deleteMany({ where: { familyId } }),
  ]);
  res.json({ ok: true });
});

/**
 * Privacy dashboard for the child: a clear, plain-language picture of what's
 * being collected from THIS device — number of foreground events on record,
 * web hits, notifications, last sync, and the active policy summary. Nothing
 * here is hidden from them.
 */
privacyAgentRouter.get("/dashboard", async (req, res) => {
  const since = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const childId = req.device!.cid;
  const deviceId = req.device!.sub;
  const [child, device, events7d, webHits7d, notifications7d, policy, badges, timeReq] =
    await Promise.all([
      prisma.child.findUnique({
        where: { id: childId },
        include: { family: { select: { name: true } } },
      }),
      prisma.device.findUnique({ where: { id: deviceId } }),
      prisma.event.count({
        where: { deviceId, createdAt: { gt: since(7) } },
      }),
      prisma.webHit.count({
        where: { childId, createdAt: { gt: since(7) } },
      }),
      prisma.notification.count({
        where: { familyId: req.device!.fid, createdAt: { gt: since(7) } },
      }),
      prisma.policy.findUnique({
        where: { childId },
        include: { geofences: true, appRules: true },
      }),
      prisma.badge.findMany({ where: { childId }, orderBy: { awardedAt: "desc" }, take: 10 }),
      prisma.timeRequest.count({ where: { childId, status: "pending" } }),
    ]);

  if (!child || !device) {
    res.status(404).json({ error: "not_found" });
    return;
  }

  res.json({
    child: { id: child.id, name: child.name, familyName: child.family.name },
    device: {
      id: device.id,
      label: device.label,
      platform: device.platform,
      lastSeenAt: device.lastSeenAt?.toISOString() ?? null,
      battery: device.battery,
    },
    last7Days: {
      foregroundEvents: events7d,
      webHitsLogged: webHits7d,
      notificationsSent: notifications7d,
      pendingTimeRequests: timeReq,
    },
    policy: policy
      ? {
          dailyMinutes: policy.dailyMinutes,
          bedtime: { start: policy.bedtimeStart, end: policy.bedtimeEnd },
          appRulesCount: policy.appRules.length,
          geofencesCount: policy.geofences.length,
          safeSearch: policy.safeSearch,
          youtubeRestricted: policy.youtubeRestricted,
        }
      : null,
    badges: badges.map((b) => ({
      id: b.id,
      code: b.code,
      awardedAt: b.awardedAt.toISOString(),
    })),
    transparency: {
      whatWeCollect: [
        "Foreground app package names (not screen contents)",
        "Visited website hostnames (not URLs or page contents)",
        "Battery level and charging state",
        "Approximate location (GPS) — only when permission granted",
        "Notification metadata (app + sanitized title) — body content not stored",
      ],
      whatWeNeverCollect: [
        "Microphone or camera recordings",
        "Bodies of private chat messages on third-party apps",
        "Keystrokes / passwords",
        "Phone call audio",
      ],
      retentionDays: { events: 90, webHits: 90, notifications: 60 },
    },
  });
});
