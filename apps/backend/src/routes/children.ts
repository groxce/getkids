import { Router } from "express";
import { CreateChildInput } from "@getkids/shared";
import { prisma } from "../db.js";
import { requireParent } from "../middleware.js";
import { serializePolicy } from "../policy.js";

export const childrenRouter = Router();

childrenRouter.use(requireParent);

childrenRouter.get("/", async (req, res) => {
  const familyId = req.parent!.fid;
  const children = await prisma.child.findMany({
    where: { familyId },
    include: {
      devices: true,
      policy: { include: { geofences: true, appRules: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  res.json({
    children: children.map((c) => ({
      id: c.id,
      familyId: c.familyId,
      name: c.name,
      birthYear: c.birthYear,
      avatarUrl: c.avatarUrl,
      createdAt: c.createdAt.toISOString(),
      devices: c.devices.map((d) => serializeDevice(d)),
      policy: c.policy ? serializePolicy(c.policy) : null,
    })),
  });
});

childrenRouter.post("/", async (req, res) => {
  const parsed = CreateChildInput.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "bad_input" });
    return;
  }
  const familyId = req.parent!.fid;
  const child = await prisma.child.create({
    data: {
      familyId,
      name: parsed.data.name,
      birthYear: parsed.data.birthYear ?? null,
      policy: {
        create: {
          // sensible defaults
          dailyMinutes: 120,
          bedtimeStart: "21:00",
          bedtimeEnd: "06:00",
          webCategoriesJson: JSON.stringify({
            adult: true,
            gambling: true,
            drugs: true,
            violence: true,
            weapons: true,
          }),
        },
      },
    },
  });
  res.json({
    id: child.id,
    familyId: child.familyId,
    name: child.name,
    birthYear: child.birthYear,
    avatarUrl: child.avatarUrl,
    createdAt: child.createdAt.toISOString(),
  });
});

childrenRouter.delete("/:id", async (req, res) => {
  const familyId = req.parent!.fid;
  const child = await prisma.child.findUnique({ where: { id: req.params.id } });
  if (!child || child.familyId !== familyId) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  await prisma.child.delete({ where: { id: child.id } });
  res.json({ ok: true });
});

function serializeDevice(d: {
  id: string;
  childId: string;
  label: string;
  platform: string;
  lastSeenAt: Date | null;
  battery: number | null;
  isCharging: boolean | null;
  currentApp: string | null;
  network: string | null;
  createdAt: Date;
}) {
  return {
    id: d.id,
    childId: d.childId,
    label: d.label,
    platform: d.platform as "android" | "ios" | "web",
    lastSeenAt: d.lastSeenAt?.toISOString() ?? null,
    battery: d.battery,
    isCharging: d.isCharging,
    currentApp: d.currentApp,
    network: d.network,
    createdAt: d.createdAt.toISOString(),
  };
}
