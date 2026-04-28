import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireDevice, requireParent } from "../middleware.js";
import { emitDeviceChat, emitFamilyChat } from "../realtime.js";
import { notifyFamily } from "../notifier.js";

export const chatParentRouter = Router();
export const chatAgentRouter = Router();

chatParentRouter.use(requireParent);
chatAgentRouter.use(requireDevice);

const SendInput = z.object({
  text: z.string().min(1).max(2000),
  childId: z.string().optional(), // omit = whole-family channel
});

chatParentRouter.get("/", async (req, res) => {
  const childId = (req.query.childId as string | undefined) ?? null;
  const items = await prisma.chatMessage.findMany({
    where: { familyId: req.parent!.fid, ...(childId ? { childId } : {}) },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  res.json({ messages: items.reverse().map(serialize) });
});

chatParentRouter.post("/", async (req, res) => {
  const parsed = SendInput.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "bad_input" });
    return;
  }
  if (parsed.data.childId) {
    const c = await prisma.child.findUnique({ where: { id: parsed.data.childId } });
    if (!c || c.familyId !== req.parent!.fid) {
      res.status(404).json({ error: "child_not_found" });
      return;
    }
  }
  const m = await prisma.chatMessage.create({
    data: {
      familyId: req.parent!.fid,
      childId: parsed.data.childId ?? null,
      senderKind: "parent",
      senderId: req.parent!.sub,
      text: parsed.data.text,
    },
  });
  const payload = serialize(m);
  emitFamilyChat(req.parent!.fid, payload);
  // Push to the child's device(s) in real-time too
  if (parsed.data.childId) {
    const devices = await prisma.device.findMany({
      where: { childId: parsed.data.childId },
      select: { id: true },
    });
    for (const d of devices) emitDeviceChat(d.id, payload);
  }
  res.json({ message: payload });
});

chatAgentRouter.get("/", async (req, res) => {
  const child = await prisma.child.findUnique({ where: { id: req.device!.cid } });
  if (!child) {
    res.status(404).json({ error: "no_child" });
    return;
  }
  const items = await prisma.chatMessage.findMany({
    where: {
      familyId: child.familyId,
      OR: [{ childId: child.id }, { childId: null }],
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  res.json({ messages: items.reverse().map(serialize) });
});

chatAgentRouter.post("/", async (req, res) => {
  const parsed = SendInput.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "bad_input" });
    return;
  }
  const child = await prisma.child.findUnique({ where: { id: req.device!.cid } });
  if (!child) {
    res.status(404).json({ error: "no_child" });
    return;
  }
  const m = await prisma.chatMessage.create({
    data: {
      familyId: child.familyId,
      childId: child.id,
      senderKind: "child",
      senderId: req.device!.sub,
      text: parsed.data.text,
    },
  });
  const payload = serialize(m);
  emitFamilyChat(child.familyId, payload);
  await notifyFamily({
    familyId: child.familyId,
    topic: "chat",
    title: `${child.name}: new message`,
    body: parsed.data.text.slice(0, 140),
    severity: "info",
    payload: { childId: child.id, messageId: m.id },
  }).catch(() => undefined);
  res.json({ message: payload });
});

function serialize(m: Awaited<ReturnType<typeof prisma.chatMessage.findUnique>>) {
  if (!m) return null as never;
  return {
    id: m.id,
    childId: m.childId,
    senderKind: m.senderKind as "parent" | "child",
    senderId: m.senderId,
    text: m.text,
    createdAt: m.createdAt.toISOString(),
  };
}
