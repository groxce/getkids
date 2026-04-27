import { io, type Socket } from "socket.io-client";
import { API_URL } from "./api";
import { useStore } from "./store";

let socket: Socket | null = null;

export function connectParentSocket(token: string): Socket {
  if (socket) {
    socket.disconnect();
  }
  socket = io(API_URL, {
    auth: { role: "parent", token },
    transports: ["websocket"],
  });
  socket.on("device.update", (payload) => {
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
