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

export interface NotificationPrefs {
  pushEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  emailAddress: string | null;
  smsNumber: string | null;
  topics: Record<string, boolean>;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
}

export interface NotificationItem {
  id: string;
  topic: string;
  title: string;
  body: string;
  payload: unknown;
  readAt: string | null;
  createdAt: string;
}

export interface TimeRequestItem {
  id: string;
  childId: string;
  childName?: string;
  deviceId: string | null;
  minutes: number;
  reason: string | null;
  status: "pending" | "approved" | "denied" | "expired";
  decidedBy: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface ChatItem {
  id: string;
  childId: string | null;
  senderKind: "parent" | "child";
  senderId: string;
  text: string;
  createdAt: string;
}

export interface BadgeItem {
  id: string;
  code: string;
  awardedAt: string;
  payload: unknown;
}

export interface AuditEntry {
  id: string;
  action: string;
  targetKind: string;
  targetId: string;
  payload: unknown;
  createdAt: string;
  parent: { id: string; email: string; name: string };
}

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
  // engagement & notifications
  getNotificationPrefs: (token: string) =>
    http<{ prefs: NotificationPrefs }>(`/api/notifications/prefs`, {}, token),
  updateNotificationPrefs: (token: string, patch: Partial<NotificationPrefs>) =>
    http<{ prefs: NotificationPrefs }>(
      `/api/notifications/prefs`,
      { method: "PATCH", body: JSON.stringify(patch) },
      token,
    ),
  listNotifications: (token: string, limit = 50) =>
    http<{ notifications: NotificationItem[] }>(`/api/notifications?limit=${limit}`, {}, token),
  markNotificationRead: (token: string, id: string) =>
    http<{ ok: true }>(`/api/notifications/${id}/read`, { method: "POST" }, token),
  listTimeRequests: (token: string, status?: "pending" | "approved" | "denied") =>
    http<{ requests: TimeRequestItem[] }>(
      `/api/time-requests${status ? `?status=${status}` : ""}`,
      {},
      token,
    ),
  decideTimeRequest: (token: string, id: string, approve: boolean, minutes?: number) =>
    http<{ request: TimeRequestItem }>(
      `/api/time-requests/${id}/decision`,
      { method: "POST", body: JSON.stringify({ approve, minutes }) },
      token,
    ),
  listChat: (token: string, childId?: string) =>
    http<{ messages: ChatItem[] }>(
      `/api/chat${childId ? `?childId=${childId}` : ""}`,
      {},
      token,
    ),
  sendChat: (token: string, text: string, childId?: string) =>
    http<{ message: ChatItem }>(
      `/api/chat`,
      { method: "POST", body: JSON.stringify({ text, childId }) },
      token,
    ),
  listBadges: (token: string, childId: string) =>
    http<{ badges: BadgeItem[] }>(`/api/badges/${childId}`, {}, token),
  listAudit: (token: string, opts: { limit?: number; cursor?: string } = {}) => {
    const params = new URLSearchParams();
    if (opts.limit) params.set("limit", String(opts.limit));
    if (opts.cursor) params.set("cursor", opts.cursor);
    const qs = params.toString();
    return http<{ entries: AuditEntry[]; nextCursor: string | null }>(
      `/api/audit${qs ? `?${qs}` : ""}`,
      {},
      token,
    );
  },
  requestPasswordReset: (email: string) =>
    http<{ ok: true }>(`/api/auth/password-reset/request`, {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  confirmPasswordReset: (token: string, password: string) =>
    http<{ ok: true }>(`/api/auth/password-reset/confirm`, {
      method: "POST",
      body: JSON.stringify({ token, password }),
    }),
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
