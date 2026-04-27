import { io, type Socket } from "socket.io-client";
import { api, API_URL } from "./api";
import { useStore } from "./store";

let socket: Socket | null = null;

function knownDevice(deviceId: string): boolean {
  return useStore
    .getState()
    .children.some((c) => c.devices.some((d) => d.id === deviceId));
}

async function refetchChildren(): Promise<void> {
  const token = useStore.getState().accessToken;
  if (!token) return;
  try {
    const r = await api.listChildren(token);
    useStore.getState().setChildren(r.children);
  } catch {
    // ignore — next update will try again
  }
}

export function connectParentSocket(token: string): Socket {
  if (socket) {
    socket.disconnect();
  }
  socket = io(API_URL, {
    auth: { role: "parent", token },
    transports: ["websocket"],
  });
  socket.on("device.update", (payload) => {
    if (!knownDevice(payload.deviceId)) {
      void refetchChildren();
      return;
    }
    useStore.getState().patchDevice(payload.deviceId, {
      battery: payload.battery,
      isCharging: payload.isCharging,
      currentApp: payload.currentApp,
      lastSeenAt: payload.lastSeenAt,
      network: payload.network,
    });
  });
  socket.on("event", (evt) => {
    useStore.getState().pushEvent(evt);
  });
  socket.on("alert", (alert) => {
    useStore.getState().pushAlert(alert);
  });
  return socket;
}

export function disconnectParentSocket(): void {
  socket?.disconnect();
  socket = null;
}
