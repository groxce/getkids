import { Router } from "express";
import { prisma } from "../db.js";
import { requireParent } from "../middleware.js";

export const auditRouter = Router();
auditRouter.use(requireParent);

auditRouter.get("/", async (req, res) => {
  const limit = Math.min(500, Math.max(1, Number(req.query.limit ?? 100)));
  const cursor = typeof req.query.cursor === "string" ? req.query.cursor : undefined;
  const items = await prisma.auditLog.findMany({
    where: { familyId: req.parent!.fid },
    include: { parent: true },
    orderBy: { createdAt: "desc" },
    take: limit + 1,
    ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
  });
  const nextCursor = items.length > limit ? items[items.length - 1]?.id ?? null : null;
  res.json({
    entries: items.slice(0, limit).map((e) => ({
      id: e.id,
      action: e.action,
      targetKind: e.targetKind,
      targetId: e.targetId,
      payload: safe(e.payloadJson),
      createdAt: e.createdAt.toISOString(),
      parent: { id: e.parent.id, email: e.parent.email, name: e.parent.name },
    })),
    nextCursor,
  });
});

function safe(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}
