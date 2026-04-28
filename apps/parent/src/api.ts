import type {
  Child,
  Device,
  Event,
  Geofence,
  PairingStartResult,
  Parent,
  Policy,
  PolicyUpdateInput,
  WebHit,
} from "@getkids/shared";

export const API_URL = (import.meta.env.VITE_API_URL as string) ?? "http://localhost:4000";

interface AuthState {
  accessToken: string;
  refreshToken: string;
  parent: Parent;
}

const KEY = "getkids.parent.auth";

export function loadAuth(): AuthState | null {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthState;
  } catch {
    return null;
  }
}

export function saveAuth(state: AuthState): void {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function clearAuth(): void {
  localStorage.removeItem(KEY);
}

async function http<T>(
  path: string,
  init: RequestInit = {},
  token?: string,
): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
  }
  return (await res.json()) as T;
}

export const api = {
  register: (input: { email: string; password: string; name: string }) =>
    http<{ accessToken: string; refreshToken: string; parent: Parent }>(`/api/auth/register`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  login: (input: { email: string; password: string }) =>
    http<{ accessToken: string; refreshToken: string; parent: Parent }>(`/api/auth/login`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  me: (token: string) => http<Parent>(`/api/auth/me`, {}, token),
  listChildren: (token: string) =>
    http<{ children: (Child & { devices: Device[]; policy: Policy | null })[] }>(
      `/api/children`,
      {},
      token,
    ),
  createChild: (token: string, input: { name: string; birthYear?: number }) =>
    http<Child>(
      `/api/children`,
      { method: "POST", body: JSON.stringify(input) },
      token,
    ),
  startPairing: (token: string, childId: string) =>
    http<PairingStartResult>(
      `/api/pairing/start`,
      { method: "POST", body: JSON.stringify({ childId }) },
      token,
    ),
  getPolicy: (token: string, childId: string) =>
    http<{ policy: Policy }>(`/api/policies/${childId}`, {}, token),
  updatePolicy: (token: string, childId: string, input: PolicyUpdateInput) =>
    http<{ policy: Policy }>(
      `/api/policies/${childId}`,
      { method: "PUT", body: JSON.stringify(input) },
      token,
    ),
  addGeofence: (
    token: string,
    childId: string,
    input: { name: string; lat: number; lng: number; radiusM: number; color?: string | null },
  ) =>
    http<{ geofence: Geofence }>(
      `/api/policies/${childId}/geofences`,
      { method: "POST", body: JSON.stringify(input) },
      token,
    ),
  deleteGeofence: (token: string, childId: string, id: string) =>
    http<{ ok: true }>(`/api/policies/${childId}/geofences/${id}`, { method: "DELETE" }, token),
  listWebHits: (
    token: string,
    childId: string,
    opts: { limit?: number; cursor?: string; action?: "block" | "allow" } = {},
  ) => {
    const params = new URLSearchParams();
    if (opts.limit) params.set("limit", String(opts.limit));
    if (opts.cursor) params.set("cursor", opts.cursor);
    if (opts.action) params.set("action", opts.action);
    const qs = params.toString();
    return http<{ webhits: WebHit[]; nextCursor: string | null }>(
      `/api/policies/${childId}/webhits${qs ? `?${qs}` : ""}`,
      {},
      token,
    );
  },
  listEvents: (token: string, deviceId: string, limit = 100) =>
    http<{ events: Event[] }>(`/api/devices/${deviceId}/events?limit=${limit}`, {}, token),
  command: (
    token: string,
    deviceId: string,
    kind:
      | "lock"
      | "unlock"
      | "refreshPolicy"
      | "ring"
      | "snapshot"
      | "mirror.start"
      | "mirror.end"
      | "reboot",
  ) =>
    http<{ ok: true }>(
      `/api/devices/${deviceId}/commands`,
      { method: "POST", body: JSON.stringify({ kind }) },
      token,
    ),
};
