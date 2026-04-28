import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireDevice, requireParent } from "../middleware.js";
import { emitTimeRequest, emitTimeRequestDecision } from "../realtime.js";
import { notifyFamily } from "../notifier.js";

export const timeRequestsParentRouter = Router();
export const timeRequestsAgentRouter = Router();

timeRequestsParentRouter.use(requireParent);
timeRequestsAgentRouter.use(requireDevice);

const CreateInput = z.object({
  minutes: z.number().int().min(1).max(180),
  reason: z.string().max(280).optional(),
});

const DecisionInput = z.object({
  approve: z.boolean(),
  minutes: z.number().int().min(1).max(180).optional(),
});

// agent: child requests more time
timeRequestsAgentRouter.post("/", async (req, res) => {
  const parsed = CreateInput.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "bad_input" });
    return;
  }
  const child = await prisma.child.findUnique({ where: { id: req.device!.cid } });
  if (!child) {
    res.status(404).json({ error: "no_child" });
    return;
  }
  const tr = await prisma.timeRequest.create({
    data: {
      childId: child.id,
      deviceId: req.device!.sub,
      minutes: parsed.data.minutes,
      reason: parsed.data.reason ?? null,
    },
  });
  emitTimeRequest(child.familyId, {
    id: tr.id,
    childId: tr.childId,
    minutes: tr.minutes,
    reason: tr.reason,
    status: tr.status,
    createdAt: tr.createdAt.toISOString(),
  });
  await notifyFamily({
    familyId: child.familyId,
    topic: "request",
    title: `${child.name} asked for ${tr.minutes} more minutes`,
    body: tr.reason ?? "(no reason given)",
    severity: "info",
    payload: { requestId: tr.id, childId: child.id, minutes: tr.minutes },
  });
  res.json({ request: serialize(tr) });
});

// agent: list own pending requests
timeRequestsAgentRouter.get("/", async (req, res) => {
  const items = await prisma.timeRequest.findMany({
    where: { childId: req.device!.cid },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  res.json({ requests: items.map(serialize) });
});

// parent: list family requests
timeRequestsParentRouter.get("/", async (req, res) => {
  const status = req.query.status as string | undefined;
  const items = await prisma.timeRequest.findMany({
    where: {
      child: { familyId: req.parent!.fid },
      ...(status ? { status } : {}),
    },
    include: { child: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  res.json({ requests: items.map((tr) => ({ ...serialize(tr), childName: tr.child.name })) });
});

// parent: approve / deny
timeRequestsParentRouter.post("/:id/decision", async (req, res) => {
  const parsed = DecisionInput.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "bad_input" });
    return;
  }
  const tr = await prisma.timeRequest.findUnique({ where: { id: req.params.id }, include: { child: true } });
  if (!tr || tr.child.familyId !== req.parent!.fid) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  if (tr.status !== "pending") {
    res.status(409).json({ error: "already_decided" });
    return;
  }
  const minutes = parsed.data.minutes ?? tr.minutes;
  const updated = await prisma.timeRequest.update({
    where: { id: tr.id },
    data: {
      status: parsed.data.approve ? "approved" : "denied",
      decidedBy: req.parent!.sub,
      decidedAt: new Date(),
      minutes,
    },
  });
  if (tr.deviceId) {
    emitTimeRequestDecision(tr.deviceId, {
      id: tr.id,
      status: parsed.data.approve ? "approved" : "denied",
      minutes,
    });
  }
  res.json({ request: serialize(updated) });
});

function serialize(tr: Awaited<ReturnType<typeof prisma.timeRequest.findUnique>>) {
  if (!tr) return null;
  return {
    id: tr.id,
    childId: tr.childId,
    deviceId: tr.deviceId,
    minutes: tr.minutes,
    reason: tr.reason,
    status: tr.status,
    decidedBy: tr.decidedBy,
    decidedAt: tr.decidedAt?.toISOString() ?? null,
    createdAt: tr.createdAt.toISOString(),
  };
}
