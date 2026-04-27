import { io, type Socket } from "socket.io-client";
import { API_URL } from "./api";
import type { Command, Heartbeat, EventInput } from "@getkids/shared";

let socket: Socket | null = null;

export interface ChildSocket {
  socket: Socket;
  send: {
    heartbeat: (hb: Heartbeat) => void;
    event: (e: EventInput) => void;
  };
}

export function connectChildSocket(
  deviceToken: string,
  onCommand: (cmd: Command) => void,
): ChildSocket {
  if (socket) socket.disconnect();
  socket = io(API_URL, {
    auth: { role: "device", token: deviceToken },
    transports: ["websocket"],
  });
  socket.on("command", (cmd: Command) => {
    onCommand(cmd);
  });
  return {
    socket,
    send: {
      heartbeat: (hb) => socket?.emit("heartbeat", hb),
      event: (e) => socket?.emit("event", e),
    },
  };
}

export function disconnectChildSocket(): void {
  socket?.disconnect();
  socket = null;
}
