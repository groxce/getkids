import { Router } from "express";
import { prisma } from "../db.js";
import { requireParent } from "../middleware.js";
import { buildUsageReport, reportToCsv } from "../reports.js";

export const reportsRouter = Router();

reportsRouter.use(requireParent);

reportsRouter.get("/:childId/usage", async (req, res) => {
  const child = await prisma.child.findUnique({ where: { id: req.params.childId } });
  if (!child || child.familyId !== req.parent!.fid) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  const { start, end } = parseRange(req.query);
  const report = await buildUsageReport({ childId: child.id, start, end });
  res.json(report);
});

reportsRouter.get("/:childId/export", async (req, res) => {
  const child = await prisma.child.findUnique({ where: { id: req.params.childId } });
  if (!child || child.familyId !== req.parent!.fid) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  const { start, end } = parseRange(req.query);
  const fmt = (req.query.format as string) ?? "json";
  const report = await buildUsageReport({ childId: child.id, start, end });

  if (fmt === "csv") {
    res.setHeader("content-type", "text/csv; charset=utf-8");
    res.setHeader(
      "content-disposition",
      `attachment; filename="getkids-${child.id}-${ymd(start)}_${ymd(end)}.csv"`,
    );
    res.send(reportToCsv(report));
    return;
  }
  res.setHeader("content-type", "application/json");
  res.setHeader(
    "content-disposition",
    `attachment; filename="getkids-${child.id}-${ymd(start)}_${ymd(end)}.json"`,
  );
  res.send(JSON.stringify(report, null, 2));
});

function parseRange(q: unknown): { start: Date; end: Date } {
  const obj = q as Record<string, string | undefined>;
  const now = new Date();
  const defStart = new Date(now.getTime() - 7 * 86_400_000);
  const start = obj.start ? new Date(obj.start) : defStart;
  const end = obj.end ? new Date(obj.end) : now;
  if (Number.isNaN(start.getTime())) throw new Error("bad_start");
  if (Number.isNaN(end.getTime())) throw new Error("bad_end");
  return { start, end };
}

function ymd(d: Date): string {
  return d.toISOString().slice(0, 10);
}
