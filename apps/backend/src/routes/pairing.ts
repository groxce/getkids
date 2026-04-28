import { Router } from "express";
import { PairingCompleteInput, PairingStartInput } from "@getkids/shared";
import { prisma } from "../db.js";
import { requireParent } from "../middleware.js";
import { makePairingCode, signDeviceToken } from "../auth.js";

export const pairingRouter = Router();

pairingRouter.post("/start", requireParent, async (req, res) => {
  const parsed = PairingStartInput.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "bad_input" });
    return;
  }
  const familyId = req.parent!.fid;
  const child = await prisma.child.findUnique({ where: { id: parsed.data.childId } });
  if (!child || child.familyId !== familyId) {
    res.status(404).json({ error: "child_not_found" });
    return;
  }

  // ensure unique 6-digit code
  let code = makePairingCode();
  for (let i = 0; i < 5; i++) {
    const existing = await prisma.pairingCode.findUnique({ where: { code } });
    if (!existing) break;
    code = makePairingCode();
  }
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await prisma.pairingCode.create({
    data: {
      code,
      familyId,
      childId: child.id,
      expiresAt,
    },
  });
  res.json({ code, expiresAt: expiresAt.toISOString() });
});

pairingRouter.post("/complete", async (req, res) => {
  const parsed = PairingCompleteInput.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "bad_input" });
    return;
  }
  const pairing = await prisma.pairingCode.findUnique({ where: { code: parsed.data.code } });
  if (!pairing) {
    res.status(404).json({ error: "code_not_found" });
    return;
  }
  if (pairing.consumedAt) {
    res.status(410).json({ error: "code_consumed" });
    return;
  }
  if (pairing.expiresAt.getTime() < Date.now()) {
    res.status(410).json({ error: "code_expired" });
    return;
  }
  const device = await prisma.device.create({
    data: {
      childId: pairing.childId,
      label: parsed.data.label,
      platform: parsed.data.platform ?? "web",
    },
  });
  await prisma.pairingCode.update({
    where: { code: pairing.code },
    data: { consumedAt: new Date() },
  });
  const deviceToken = signDeviceToken({
    sub: device.id,
    cid: pairing.childId,
    fid: pairing.familyId,
  });
  res.json({
    deviceToken,
    device: {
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
    },
  });
});
