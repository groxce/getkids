import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireParent } from "../middleware.js";
import { emitDeviceCommand } from "../realtime.js";

export const devicesRouter = Router();

devicesRouter.use(requireParent);

const CommandInput = z.object({
  kind: z.enum(["lock", "unlock", "refreshPolicy", "ring", "snapshot", "mirror.start", "mirror.end", "reboot"]),
  payload: z.record(z.unknown()).optional(),
});

devicesRouter.get("/:id", async (req, res) => {
  const device = await deviceForParent(req.params.id, req.parent!.fid);
  if (!device) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  res.json({ device });
});

devicesRouter.get("/:id/events", async (req, res) => {
  const device = await deviceForParent(req.params.id, req.parent!.fid);
  if (!device) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  const limit = Math.min(Number(req.query.limit ?? 100), 500);
  const events = await prisma.event.findMany({
    where: { deviceId: device.id },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  res.json({
    events: events.map((e) => ({
      id: e.id,
      deviceId: e.deviceId,
      kind: e.kind,
      payload: safeJson(e.payloadJson, {}),
      severity: e.severity as "info" | "warn" | "critical",
      createdAt: e.createdAt.toISOString(),
    })),
  });
});

devicesRouter.post("/:id/commands", async (req, res) => {
  const parsed = CommandInput.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "bad_input" });
    return;
  }
  const device = await deviceForParent(req.params.id, req.parent!.fid);
  if (!device) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  emitDeviceCommand(device.id, {
    kind: parsed.data.kind,
    payload: parsed.data.payload,
    issuedAt: new Date().toISOString(),
    issuedBy: req.parent!.sub,
  });
  await prisma.auditLog.create({
    data: {
      parentId: req.parent!.sub,
      familyId: req.parent!.fid,
      action: `command:${parsed.data.kind}`,
      targetKind: "device",
      targetId: device.id,
      payloadJson: JSON.stringify(parsed.data.payload ?? {}),
    },
  });
  res.json({ ok: true });
});

async function deviceForParent(deviceId: string, familyId: string) {
  const device = await prisma.device.findUnique({
    where: { id: deviceId },
    include: { child: true },
  });
  if (!device || device.child.familyId !== familyId) return null;
  return {
    id: device.id,
    childId: device.childId,
    label: device.label,
    platform: device.platform as "android" | "ios" | "web",
    lastSeenAt: device.lastSeenAt?.toISOString() ?? null,
    battery: device.battery,
    isCharging: device.isCharging,
    currentApp: device.currentApp,
    network: device.network,
    createdAt: device.createdAt.toISOString(),
  };
}

function safeJson(raw: string, fallback: unknown): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
