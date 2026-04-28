import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireParent } from "../middleware.js";

export const notificationsRouter = Router();

notificationsRouter.use(requireParent);

const PrefUpdate = z.object({
  pushEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
  smsEnabled: z.boolean().optional(),
  emailAddress: z.string().email().nullable().optional(),
  smsNumber: z.string().min(5).max(20).nullable().optional(),
  topics: z
    .object({
      geofence: z.boolean(),
      lowBattery: z.boolean(),
      sos: z.boolean(),
      webBlock: z.boolean(),
      screenTime: z.boolean(),
      request: z.boolean(),
      chat: z.boolean(),
    })
    .partial()
    .optional(),
  quietHoursStart: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  quietHoursEnd: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
});

notificationsRouter.get("/prefs", async (req, res) => {
  const pref = await prisma.notificationPref.findUnique({ where: { parentId: req.parent!.sub } });
  res.json({ prefs: serialize(pref) });
});

notificationsRouter.patch("/prefs", async (req, res) => {
  const parsed = PrefUpdate.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "bad_input" });
    return;
  }
  const data: Record<string, unknown> = {};
  if (parsed.data.pushEnabled !== undefined) data.pushEnabled = parsed.data.pushEnabled;
  if (parsed.data.emailEnabled !== undefined) data.emailEnabled = parsed.data.emailEnabled;
  if (parsed.data.smsEnabled !== undefined) data.smsEnabled = parsed.data.smsEnabled;
  if (parsed.data.emailAddress !== undefined) data.emailAddress = parsed.data.emailAddress;
  if (parsed.data.smsNumber !== undefined) data.smsNumber = parsed.data.smsNumber;
  if (parsed.data.quietHoursStart !== undefined) data.quietHoursStart = parsed.data.quietHoursStart;
  if (parsed.data.quietHoursEnd !== undefined) data.quietHoursEnd = parsed.data.quietHoursEnd;
  if (parsed.data.topics) {
    const existing = await prisma.notificationPref.findUnique({ where: { parentId: req.parent!.sub } });
    const cur = existing ? safeJson<Record<string, boolean>>(existing.topicsJson, {}) : {};
    data.topicsJson = JSON.stringify({ ...cur, ...parsed.data.topics });
  }

  const pref = await prisma.notificationPref.upsert({
    where: { parentId: req.parent!.sub },
    update: data,
    create: { parentId: req.parent!.sub, ...data },
  });
  res.json({ prefs: serialize(pref) });
});

notificationsRouter.get("/", async (req, res) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit ?? 50)));
  const items = await prisma.notification.findMany({
    where: { familyId: req.parent!.fid },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  res.json({
    notifications: items.map((n) => ({
      id: n.id,
      topic: n.topic,
      title: n.title,
      body: n.body,
      payload: safeJson(n.payloadJson, {}),
      readAt: n.readAt?.toISOString() ?? null,
      createdAt: n.createdAt.toISOString(),
    })),
  });
});

notificationsRouter.post("/:id/read", async (req, res) => {
  const n = await prisma.notification.findUnique({ where: { id: req.params.id } });
  if (!n || n.familyId !== req.parent!.fid) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  await prisma.notification.update({ where: { id: n.id }, data: { readAt: new Date() } });
  res.json({ ok: true });
});

function serialize(pref: Awaited<ReturnType<typeof prisma.notificationPref.findUnique>>) {
  if (!pref) {
    return {
      pushEnabled: true,
      emailEnabled: false,
      smsEnabled: false,
      emailAddress: null,
      smsNumber: null,
      topics: {
        geofence: true,
        lowBattery: true,
        sos: true,
        webBlock: true,
        screenTime: true,
        request: true,
        chat: true,
      },
      quietHoursStart: null,
      quietHoursEnd: null,
    };
  }
  return {
    pushEnabled: pref.pushEnabled,
    emailEnabled: pref.emailEnabled,
    smsEnabled: pref.smsEnabled,
    emailAddress: pref.emailAddress,
    smsNumber: pref.smsNumber,
    topics: safeJson<Record<string, boolean>>(pref.topicsJson, {}),
    quietHoursStart: pref.quietHoursStart,
    quietHoursEnd: pref.quietHoursEnd,
  };
}

function safeJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
