import type { Server, Socket } from "socket.io";
import { EventInput, Heartbeat } from "@getkids/shared";
import { prisma } from "./db.js";
import { verifyDeviceToken, verifyParentAccess } from "./auth.js";
import { emitDeviceUpdate, emitFamilyEvent, setIo } from "./realtime.js";
import { notifyFamily } from "./notifier.js";

interface DeviceSocketData {
  kind: "device";
  deviceId: string;
  childId: string;
  familyId: string;
}

interface ParentSocketData {
  kind: "parent";
  parentId: string;
  familyId: string;
}

type SockData = DeviceSocketData | ParentSocketData;

export function attachSocket(io: Server): void {
  setIo(io);

  io.use((socket, next) => {
    const auth = socket.handshake.auth ?? {};
    const role = auth.role as string | undefined;
    const token = auth.token as string | undefined;
    if (!token) return next(new Error("missing_token"));
    try {
      if (role === "device") {
        const payload = verifyDeviceToken(token);
        const data: DeviceSocketData = {
          kind: "device",
          deviceId: payload.sub,
          childId: payload.cid,
          familyId: payload.fid,
        };
        (socket.data as SockData) = data;
        return next();
      }
      if (role === "parent") {
        const payload = verifyParentAccess(token);
        const data: ParentSocketData = {
          kind: "parent",
          parentId: payload.sub,
          familyId: payload.fid,
        };
        (socket.data as SockData) = data;
        return next();
      }
      next(new Error("bad_role"));
    } catch {
      next(new Error("invalid_token"));
    }
  });

  io.on("connection", (socket: Socket) => {
    const data = socket.data as SockData;
    if (!data) return socket.disconnect();

    if (data.kind === "parent") {
      void socket.join(`family:${data.familyId}`);
      return;
    }

    void socket.join(`device:${data.deviceId}`);
    void prisma.device
      .update({
        where: { id: data.deviceId },
        data: { lastSeenAt: new Date() },
      })
      .catch(() => undefined);

    socket.on("heartbeat", async (raw) => {
      const parsed = Heartbeat.safeParse(raw);
      if (!parsed.success) return;
      const hb = parsed.data;
      const updated = await prisma.device
        .update({
          where: { id: data.deviceId },
          data: {
            battery: hb.battery,
            isCharging: hb.charging,
            currentApp: hb.currentApp,
            network: hb.network,
            lastSeenAt: new Date(),
          },
        })
        .catch(() => null);
      if (updated) {
        emitDeviceUpdate(data.familyId, {
          deviceId: data.deviceId,
          battery: updated.battery,
          isCharging: updated.isCharging,
          currentApp: updated.currentApp,
          network: updated.network,
          lastSeenAt: updated.lastSeenAt?.toISOString() ?? null,
        });
        // low-battery alert
        if (updated.battery !== null && updated.battery <= 15 && !updated.isCharging) {
          await notifyFamily({
            familyId: data.familyId,
            topic: "lowBattery",
            severity: "warn",
            title: "Battery low",
            body: `Device ${updated.label} is at ${updated.battery}%`,
            payload: { deviceId: data.deviceId, battery: updated.battery },
          }).catch(() => undefined);
        }
      }
    });

    socket.on("event", async (raw) => {
      const parsed = EventInput.safeParse(raw);
      if (!parsed.success) return;
      const evt = await prisma.event.create({
        data: {
          deviceId: data.deviceId,
          kind: parsed.data.kind,
          payloadJson: JSON.stringify(parsed.data.payload),
          severity: parsed.data.severity ?? inferSeverity(parsed.data.kind),
        },
      });
      emitFamilyEvent(data.familyId, {
        id: evt.id,
        deviceId: evt.deviceId,
        kind: evt.kind as never,
        payload: parsed.data.payload,
        severity: evt.severity as "info" | "warn" | "critical",
        createdAt: evt.createdAt.toISOString(),
      });
      // process geofence on location events
      if (parsed.data.kind === "location") {
        await processGeofences(data, parsed.data.payload as { lat: number; lng: number });
      }
      if (parsed.data.kind === "sos") {
        const device = await prisma.device.findUnique({ where: { id: data.deviceId } });
        await notifyFamily({
          familyId: data.familyId,
          topic: "sos",
          severity: "critical",
          title: "SOS",
          body: `${device?.label ?? "Child"} pressed SOS`,
          payload: { deviceId: data.deviceId },
        }).catch(() => undefined);
      }
      if (parsed.data.kind === "webhit") {
        const payload = parsed.data.payload as {
          host?: string;
          action?: string;
          reason?: string;
        };
        const host = payload.host?.toString().slice(0, 253);
        const action = payload.action === "block" ? "block" : "allow";
        if (host) {
          await prisma.webHit
            .create({
              data: {
                childId: data.childId,
                deviceId: data.deviceId,
                host,
                action,
                reason: payload.reason ?? null,
              },
            })
            .catch(() => undefined);
          if (action === "block") {
            await notifyFamily({
              familyId: data.familyId,
              topic: "webBlock",
              severity: "warn",
              title: "Web filter — blocked",
              body: `${host} was blocked${payload.reason ? ` (${payload.reason})` : ""}`,
              payload: { host, reason: payload.reason ?? null, deviceId: data.deviceId },
            }).catch(() => undefined);
          }
        }
      }
    });

    socket.on("disconnect", () => {
      void prisma.device
        .update({
          where: { id: data.deviceId },
          data: { lastSeenAt: new Date() },
        })
        .catch(() => undefined);
    });
  });
}

function inferSeverity(kind: string): "info" | "warn" | "critical" {
  if (kind === "sos") return "critical";
  if (
    kind === "tamper" ||
    kind === "speed" ||
    kind === "low-battery" ||
    kind === "geofence.exit" ||
    kind === "geofence.enter"
  ) {
    return "warn";
  }
  return "info";
}

interface GeofenceState {
  // keyed by `${deviceId}:${fenceId}` → was inside last time?
  [k: string]: boolean;
}

const geofenceState: GeofenceState = {};

async function processGeofences(
  data: DeviceSocketData,
  loc: { lat: number; lng: number },
): Promise<void> {
  if (typeof loc?.lat !== "number" || typeof loc?.lng !== "number") return;
  const child = await prisma.child.findUnique({
    where: { id: data.childId },
    include: { policy: { include: { geofences: true } } },
  });
  const fences = child?.policy?.geofences ?? [];
  for (const fence of fences) {
    const distM = haversine(loc.lat, loc.lng, fence.lat, fence.lng);
    const inside = distM <= fence.radiusM;
    const key = `${data.deviceId}:${fence.id}`;
    const was = geofenceState[key];
    geofenceState[key] = inside;
    if (was === undefined) continue; // first reading, no transition
    if (was === inside) continue;
    const kind = inside ? "geofence.enter" : "geofence.exit";
    const evt = await prisma.event.create({
      data: {
        deviceId: data.deviceId,
        kind,
        payloadJson: JSON.stringify({ fenceId: fence.id, name: fence.name }),
        severity: "warn",
      },
    });
    emitFamilyEvent(data.familyId, {
      id: evt.id,
      deviceId: evt.deviceId,
      kind: kind as never,
      payload: { fenceId: fence.id, name: fence.name },
      severity: "warn",
      createdAt: evt.createdAt.toISOString(),
    });
    await notifyFamily({
      familyId: data.familyId,
      topic: "geofence",
      severity: "warn",
      title: inside ? "Entered zone" : "Left zone",
      body: `${fence.name}`,
      payload: { fenceId: fence.id, name: fence.name, deviceId: data.deviceId },
    }).catch(() => undefined);
  }
}

function haversine(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
