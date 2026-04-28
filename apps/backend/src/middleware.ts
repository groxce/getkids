import type { NextFunction, Request, Response } from "express";
import {
  verifyDeviceToken,
  verifyParentAccess,
  type DeviceJwtPayload,
  type ParentJwtPayload,
} from "./auth.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      parent?: ParentJwtPayload;
      device?: DeviceJwtPayload;
    }
  }
}

export function requireParent(req: Request, res: Response, next: NextFunction): void {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    res.status(401).json({ error: "missing_token" });
    return;
  }
  const token = auth.slice("Bearer ".length);
  try {
    req.parent = verifyParentAccess(token);
    next();
  } catch {
    res.status(401).json({ error: "invalid_token" });
  }
}

export function requireDevice(req: Request, res: Response, next: NextFunction): void {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    res.status(401).json({ error: "missing_token" });
    return;
  }
  const token = auth.slice("Bearer ".length);
  try {
    req.device = verifyDeviceToken(token);
    next();
  } catch {
    res.status(401).json({ error: "invalid_token" });
  }
}
