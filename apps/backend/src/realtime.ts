import type { Server } from "socket.io";
import type { Event as ApiEvent } from "@getkids/shared";

let ioRef: Server | null = null;

export function setIo(io: Server): void {
  ioRef = io;
}

export function emitFamilyEvent(familyId: string, evt: ApiEvent): void {
  ioRef?.to(`family:${familyId}`).emit("event", evt);
}

export function emitDeviceUpdate(
  familyId: string,
  payload: {
    deviceId: string;
    battery?: number | null;
    isCharging?: boolean | null;
    currentApp?: string | null;
    lastSeenAt?: string | null;
    network?: string | null;
  },
): void {
  ioRef?.to(`family:${familyId}`).emit("device.update", payload);
}

export function emitAlert(
  familyId: string,
  payload: { severity: "info" | "warn" | "critical"; title: string; text: string; deviceId: string },
): void {
  ioRef?.to(`family:${familyId}`).emit("alert", payload);
}

export function emitDeviceCommand(
  deviceId: string,
  cmd: { kind: string; payload?: Record<string, unknown>; issuedAt: string; issuedBy: string },
): void {
  ioRef?.to(`device:${deviceId}`).emit("command", cmd);
}

export function emitPolicyUpdated(deviceId: string, policy: unknown): void {
  ioRef?.to(`device:${deviceId}`).emit("policy.updated", policy);
}

export function emitFamilyAlert(
  familyId: string,
  payload: { severity: "info" | "warn" | "critical"; title: string; text: string; deviceId?: string },
): void {
  ioRef?.to(`family:${familyId}`).emit("alert", { ...payload, deviceId: payload.deviceId ?? "" });
}

export function emitFamilyChat(
  familyId: string,
  payload: { id: string; childId: string | null; senderKind: "parent" | "child"; senderId: string; text: string; createdAt: string },
): void {
  ioRef?.to(`family:${familyId}`).emit("chat", payload);
}

export function emitDeviceChat(
  deviceId: string,
  payload: { id: string; childId: string | null; senderKind: "parent" | "child"; senderId: string; text: string; createdAt: string },
): void {
  ioRef?.to(`device:${deviceId}`).emit("chat", payload);
}

export function emitTimeRequest(
  familyId: string,
  payload: { id: string; childId: string; minutes: number; reason: string | null; status: string; createdAt: string },
): void {
  ioRef?.to(`family:${familyId}`).emit("time.request", payload);
}

export function emitTimeRequestDecision(
  deviceId: string,
  payload: { id: string; status: "approved" | "denied"; minutes: number },
): void {
  ioRef?.to(`device:${deviceId}`).emit("time.request.decision", payload);
}
