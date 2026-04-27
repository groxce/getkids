import { Router } from "express";
import { GeofenceCreateInput, PolicyUpdateInput } from "@getkids/shared";
import { prisma } from "../db.js";
import { requireParent } from "../middleware.js";
import { serializePolicy } from "../policy.js";
import { emitDeviceCommand } from "../realtime.js";

export const policiesRouter = Router();

policiesRouter.use(requireParent);

policiesRouter.get("/:childId", async (req, res) => {
  const child = await prisma.child.findUnique({ where: { id: req.params.childId } });
  if (!child || child.familyId !== req.parent!.fid) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  const policy = await prisma.policy.findUnique({
    where: { childId: child.id },
    include: { geofences: true, appRules: true },
  });
  if (!policy) {
    res.status(404).json({ error: "no_policy" });
    return;
  }
  res.json({ policy: serializePolicy(policy) });
});

policiesRouter.put("/:childId", async (req, res) => {
  const parsed = PolicyUpdateInput.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "bad_input", details: parsed.error.flatten() });
    return;
  }
  const child = await prisma.child.findUnique({ where: { id: req.params.childId } });
  if (!child || child.familyId !== req.parent!.fid) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  const data: Record<string, unknown> = {};
  if (parsed.data.dailyMinutes !== undefined) data.dailyMinutes = parsed.data.dailyMinutes;
  if (parsed.data.bedtimeStart !== undefined) data.bedtimeStart = parsed.data.bedtimeStart;
  if (parsed.data.bedtimeEnd !== undefined) data.bedtimeEnd = parsed.data.bedtimeEnd;
  if (parsed.data.studyStart !== undefined) data.studyStart = parsed.data.studyStart;
  if (parsed.data.studyEnd !== undefined) data.studyEnd = parsed.data.studyEnd;
  if (parsed.data.webCategories !== undefined)
    data.webCategoriesJson = JSON.stringify(parsed.data.webCategories);
  if (parsed.data.blockedUrls !== undefined)
    data.blockedUrlsJson = JSON.stringify(parsed.data.blockedUrls);
  if (parsed.data.allowedUrls !== undefined)
    data.allowedUrlsJson = JSON.stringify(parsed.data.allowedUrls);
  if (parsed.data.keywords !== undefined) data.keywordsJson = JSON.stringify(parsed.data.keywords);
  if (parsed.data.speedAlertKmh !== undefined) data.speedAlertKmh = parsed.data.speedAlertKmh;
  if (parsed.data.batteryAlertPct !== undefined)
    data.batteryAlertPct = parsed.data.batteryAlertPct;

  const updated = await prisma.policy.update({
    where: { childId: child.id },
    data,
    include: { geofences: true, appRules: true },
  });
  await prisma.auditLog.create({
    data: {
      parentId: req.parent!.sub,
      familyId: req.parent!.fid,
      action: "policy:update",
      targetKind: "child",
      targetId: child.id,
      payloadJson: JSON.stringify(parsed.data),
    },
  });
  // notify all devices of this child
  const devices = await prisma.device.findMany({ where: { childId: child.id } });
  for (const d of devices) {
    emitDeviceCommand(d.id, {
      kind: "refreshPolicy",
      issuedAt: new Date().toISOString(),
      issuedBy: req.parent!.sub,
    });
  }
  res.json({ policy: serializePolicy(updated) });
});

policiesRouter.post("/:childId/geofences", async (req, res) => {
  const parsed = GeofenceCreateInput.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "bad_input" });
    return;
  }
  const child = await prisma.child.findUnique({
    where: { id: req.params.childId },
    include: { policy: true },
  });
  if (!child || child.familyId !== req.parent!.fid || !child.policy) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  const fence = await prisma.geofence.create({
    data: {
      policyId: child.policy.id,
      name: parsed.data.name,
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      radiusM: parsed.data.radiusM,
      color: parsed.data.color,
    },
  });
  res.json({
    geofence: {
      id: fence.id,
      name: fence.name,
      lat: fence.lat,
      lng: fence.lng,
      radiusM: fence.radiusM,
      color: fence.color,
    },
  });
});

policiesRouter.delete("/:childId/geofences/:id", async (req, res) => {
  const child = await prisma.child.findUnique({
    where: { id: req.params.childId },
    include: { policy: true },
  });
  if (!child || child.familyId !== req.parent!.fid || !child.policy) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  const fence = await prisma.geofence.findUnique({ where: { id: req.params.id } });
  if (!fence || fence.policyId !== child.policy.id) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  await prisma.geofence.delete({ where: { id: fence.id } });
  res.json({ ok: true });
});
