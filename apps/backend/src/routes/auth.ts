import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { LoginInput, RegisterInput } from "@getkids/shared";
import { prisma } from "../db.js";
import {
  hashPassword,
  randomToken,
  sha256,
  signParentAccess,
  signParentRefresh,
  verifyParentRefresh,
  verifyPassword,
} from "../auth.js";
import { requireParent } from "../middleware.js";

export const authRouter = Router();

const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes

// Rate limits — production hardening. The defaults are generous enough for
// a real family but cheap enough to deter credential stuffing.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const resetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

authRouter.post("/register", registerLimiter, async (req, res) => {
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
  const refresh = await issueRefreshToken(membership.parentId, family.id, membership.role);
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

authRouter.post("/login", loginLimiter, async (req, res) => {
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
  const refresh = await issueRefreshToken(parent.id, membership.familyId, membership.role);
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

// Rotating refresh: each refresh issues a new token and revokes the old one.
// Reusing a revoked token is treated as a possible theft and revokes the whole
// chain for that parent (defense in depth).
authRouter.post("/refresh", async (req, res) => {
  const refreshToken = req.body?.refreshToken;
  if (typeof refreshToken !== "string") {
    res.status(400).json({ error: "bad_input" });
    return;
  }
  let payload;
  try {
    payload = verifyParentRefresh(refreshToken);
  } catch {
    res.status(401).json({ error: "invalid_refresh" });
    return;
  }
  const tokenHash = sha256(refreshToken);
  const row = await prisma.refreshToken.findUnique({ where: { tokenHash } });
  if (!row) {
    res.status(401).json({ error: "invalid_refresh" });
    return;
  }
  if (row.revokedAt) {
    // Reuse detected — assume theft, revoke all tokens for this parent.
    await prisma.refreshToken.updateMany({
      where: { parentId: row.parentId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    res.status(401).json({ error: "refresh_reuse_detected" });
    return;
  }
  if (row.expiresAt.getTime() < Date.now()) {
    res.status(401).json({ error: "expired_refresh" });
    return;
  }
  await prisma.refreshToken.update({
    where: { tokenHash },
    data: { revokedAt: new Date() },
  });
  const access = signParentAccess({ sub: payload.sub, fid: payload.fid, role: payload.role });
  const refresh = await issueRefreshToken(payload.sub, payload.fid, payload.role);
  res.json({ accessToken: access, refreshToken: refresh });
});

// Logout = revoke this refresh token.
authRouter.post("/logout", async (req, res) => {
  const refreshToken = req.body?.refreshToken;
  if (typeof refreshToken !== "string") {
    res.json({ ok: true });
    return;
  }
  await prisma.refreshToken
    .update({ where: { tokenHash: sha256(refreshToken) }, data: { revokedAt: new Date() } })
    .catch(() => undefined);
  res.json({ ok: true });
});

const PasswordResetRequest = z.object({ email: z.string().email() });
const PasswordResetConfirm = z.object({
  token: z.string().min(20),
  password: z.string().min(8).max(128),
});

// Always returns 200 to avoid revealing which emails exist. The actual reset
// link is logged via the same channel as other notifications — wire SES /
// Resend in notifier.ts to dispatch real emails.
authRouter.post("/password-reset/request", resetLimiter, async (req, res) => {
  const parsed = PasswordResetRequest.safeParse(req.body);
  if (!parsed.success) {
    res.json({ ok: true });
    return;
  }
  const parent = await prisma.parent.findUnique({ where: { email: parsed.data.email } });
  if (!parent) {
    res.json({ ok: true });
    return;
  }
  const token = randomToken();
  await prisma.passwordResetToken.create({
    data: {
      parentId: parent.id,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + RESET_TTL_MS),
    },
  });
  // eslint-disable-next-line no-console
  console.info(
    `[auth:password-reset] parent=${parent.email} token=${token} (expires in 30 min)`,
  );
  res.json({ ok: true });
});

authRouter.post("/password-reset/confirm", async (req, res) => {
  const parsed = PasswordResetConfirm.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "bad_input" });
    return;
  }
  const row = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: sha256(parsed.data.token) },
  });
  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) {
    res.status(400).json({ error: "invalid_or_expired" });
    return;
  }
  const passwordHash = await hashPassword(parsed.data.password);
  await prisma.$transaction([
    prisma.parent.update({ where: { id: row.parentId }, data: { passwordHash } }),
    prisma.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
    prisma.refreshToken.updateMany({
      where: { parentId: row.parentId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
  res.json({ ok: true });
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

async function issueRefreshToken(parentId: string, fid: string, role: string): Promise<string> {
  const token = signParentRefresh({ sub: parentId, fid, role });
  await prisma.refreshToken.create({
    data: {
      parentId,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
  });
  return token;
}
