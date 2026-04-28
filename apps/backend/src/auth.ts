import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "./env.js";

export interface ParentJwtPayload {
  sub: string; // parent id
  fid: string; // family id
  role: string;
}

export interface DeviceJwtPayload {
  sub: string; // device id
  cid: string; // child id
  fid: string; // family id
}

export const hashPassword = (plain: string) => bcrypt.hash(plain, 10);
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);

export function signParentAccess(payload: ParentJwtPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: "15m" });
}

export function signParentRefresh(payload: ParentJwtPayload): string {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, { expiresIn: "30d" });
}

export function verifyParentAccess(token: string): ParentJwtPayload {
  return jwt.verify(token, env.JWT_SECRET) as ParentJwtPayload;
}

export function verifyParentRefresh(token: string): ParentJwtPayload {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as ParentJwtPayload;
}

export function signDeviceToken(payload: DeviceJwtPayload): string {
  // long-lived; rotated on tamper / reset
  return jwt.sign(payload, env.DEVICE_TOKEN_SECRET, { expiresIn: "365d" });
}

export function verifyDeviceToken(token: string): DeviceJwtPayload {
  return jwt.verify(token, env.DEVICE_TOKEN_SECRET) as DeviceJwtPayload;
}

export function makePairingCode(): string {
  // 6-digit numeric, leading zeros allowed
  return Math.floor(Math.random() * 1_000_000)
    .toString()
    .padStart(6, "0");
}

/** SHA-256 hex hash — fast, deterministic, used for indexing refresh / reset tokens. */
export function sha256(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

/** 256-bit URL-safe token, e.g. for password resets and refresh rotation. */
export function randomToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}
