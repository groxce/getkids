import { Router } from "express";
import { prisma } from "../db.js";
import { requireParent } from "../middleware.js";

export const badgesRouter = Router();
badgesRouter.use(requireParent);

badgesRouter.get("/:childId", async (req, res) => {
  const child = await prisma.child.findUnique({ where: { id: req.params.childId } });
  if (!child || child.familyId !== req.parent!.fid) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  const items = await prisma.badge.findMany({
    where: { childId: child.id },
    orderBy: { awardedAt: "desc" },
  });
  res.json({
    badges: items.map((b) => ({
      id: b.id,
      code: b.code,
      awardedAt: b.awardedAt.toISOString(),
      payload: safe(b.payloadJson),
    })),
  });
});

function safe(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}
