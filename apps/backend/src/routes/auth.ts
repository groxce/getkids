import { Router } from "express";
import { LoginInput, RegisterInput } from "@getkids/shared";
import { prisma } from "../db.js";
import {
  hashPassword,
  signParentAccess,
  signParentRefresh,
  verifyParentRefresh,
  verifyPassword,
} from "../auth.js";
import { requireParent } from "../middleware.js";

export const authRouter = Router();

authRouter.post("/register", async (req, res) => {
  const parsed = RegisterInput.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "bad_input", details: parsed.error.flatten() });
    return;
  }
  const { email, password, name } = parsed.data;
  const existing = await prisma.parent.findUnique({ where: { email } });
  if (existing) {
    res.status(409).json({ error: "email_taken" });
    return;
  }
  const passwordHash = await hashPassword(password);

  const family = await prisma.family.create({
    data: {
      name: `${name}'s family`,
      parents: {
        create: {
          role: "OWNER",
          parent: {
            create: { email, passwordHash, name },
          },
        },
      },
    },
    include: { parents: { include: { parent: true } } },
  });
  const membership = family.parents[0];
  if (!membership) {
    res.status(500).json({ error: "internal" });
    return;
  }
  const access = signParentAccess({
    sub: membership.parentId,
    fid: family.id,
    role: membership.role,
  });
  const refresh = signParentRefresh({
    sub: membership.parentId,
    fid: family.id,
    role: membership.role,
  });
  res.json({
    accessToken: access,
    refreshToken: refresh,
    parent: {
      id: membership.parent.id,
      email: membership.parent.email,
      name: membership.parent.name,
      familyId: family.id,
      role: membership.role,
      createdAt: membership.parent.createdAt.toISOString(),
    },
  });
});

authRouter.post("/login", async (req, res) => {
  const parsed = LoginInput.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "bad_input" });
    return;
  }
  const { email, password } = parsed.data;
  const parent = await prisma.parent.findUnique({
    where: { email },
    include: { memberships: true },
  });
  if (!parent) {
    res.status(401).json({ error: "invalid_credentials" });
    return;
  }
  const ok = await verifyPassword(password, parent.passwordHash);
  if (!ok) {
    res.status(401).json({ error: "invalid_credentials" });
    return;
  }
  const membership = parent.memberships[0];
  if (!membership) {
    res.status(403).json({ error: "no_family" });
    return;
  }
  const access = signParentAccess({ sub: parent.id, fid: membership.familyId, role: membership.role });
  const refresh = signParentRefresh({ sub: parent.id, fid: membership.familyId, role: membership.role });
  res.json({
    accessToken: access,
    refreshToken: refresh,
    parent: {
      id: parent.id,
      email: parent.email,
      name: parent.name,
      familyId: membership.familyId,
      role: membership.role,
      createdAt: parent.createdAt.toISOString(),
    },
  });
});

authRouter.post("/refresh", async (req, res) => {
  const refreshToken = req.body?.refreshToken;
  if (typeof refreshToken !== "string") {
    res.status(400).json({ error: "bad_input" });
    return;
  }
  try {
    const payload = verifyParentRefresh(refreshToken);
    const access = signParentAccess({ sub: payload.sub, fid: payload.fid, role: payload.role });
    res.json({ accessToken: access });
  } catch {
    res.status(401).json({ error: "invalid_refresh" });
  }
});

authRouter.get("/me", requireParent, async (req, res) => {
  const parent = await prisma.parent.findUnique({
    where: { id: req.parent!.sub },
    include: { memberships: true },
  });
  if (!parent) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  const membership = parent.memberships.find((m) => m.familyId === req.parent!.fid);
  res.json({
    id: parent.id,
    email: parent.email,
    name: parent.name,
    familyId: req.parent!.fid,
    role: membership?.role ?? "OWNER",
    createdAt: parent.createdAt.toISOString(),
  });
});
