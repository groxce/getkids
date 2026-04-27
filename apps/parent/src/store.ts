import { create } from "zustand";
import type { Child, Device, Event, Parent, Policy } from "@getkids/shared";
import { clearAuth, loadAuth, saveAuth } from "./api";

interface AuthSlice {
  accessToken: string | null;
  refreshToken: string | null;
  parent: Parent | null;
  setAuth: (a: { accessToken: string; refreshToken: string; parent: Parent }) => void;
  logout: () => void;
}

interface DataSlice {
  children: (Child & { devices: Device[]; policy: Policy | null })[];
  events: Event[];
  alerts: { severity: "info" | "warn" | "critical"; title: string; text: string; deviceId: string; ts: number }[];
  setChildren: (
    cs: (Child & { devices: Device[]; policy: Policy | null })[],
  ) => void;
  pushEvent: (e: Event) => void;
  pushAlert: (a: {
    severity: "info" | "warn" | "critical";
    title: string;
    text: string;
    deviceId: string;
  }) => void;
  patchDevice: (
    deviceId: string,
    patch: Partial<Pick<Device, "battery" | "isCharging" | "currentApp" | "lastSeenAt" | "network">>,
  ) => void;
}

const initialAuth = loadAuth();

export const useStore = create<AuthSlice & DataSlice>((set) => ({
  accessToken: initialAuth?.accessToken ?? null,
  refreshToken: initialAuth?.refreshToken ?? null,
  parent: initialAuth?.parent ?? null,
  setAuth: ({ accessToken, refreshToken, parent }) => {
    saveAuth({ accessToken, refreshToken, parent });
    set({ accessToken, refreshToken, parent });
  },
  logout: () => {
    clearAuth();
    set({ accessToken: null, refreshToken: null, parent: null, children: [], events: [], alerts: [] });
  },

  children: [],
  events: [],
  alerts: [],
  setChildren: (children) => set({ children }),
  pushEvent: (e) => set((s) => ({ events: [e, ...s.events].slice(0, 200) })),
  pushAlert: (a) =>
    set((s) => ({
      alerts: [{ ...a, ts: Date.now() }, ...s.alerts].slice(0, 50),
    })),
  patchDevice: (deviceId, patch) =>
    set((s) => ({
      children: s.children.map((c) => ({
        ...c,
        devices: c.devices.map((d) => (d.id === deviceId ? { ...d, ...patch } : d)),
      })),
    })),
}));
