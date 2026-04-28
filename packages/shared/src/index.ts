import { z } from "zod";

// ---------- auth ----------

export const RegisterInput = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(80),
});
export type RegisterInput = z.infer<typeof RegisterInput>;

export const LoginInput = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof LoginInput>;

export const TokenPair = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
});
export type TokenPair = z.infer<typeof TokenPair>;

// ---------- core entities ----------

export const Parent = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  familyId: z.string(),
  role: z.enum(["OWNER", "ADMIN", "VIEWER"]),
  createdAt: z.string(),
});
export type Parent = z.infer<typeof Parent>;

export const Child = z.object({
  id: z.string(),
  familyId: z.string(),
  name: z.string(),
  birthYear: z.number().int().nullable(),
  avatarUrl: z.string().nullable(),
  createdAt: z.string(),
});
export type Child = z.infer<typeof Child>;

export const Device = z.object({
  id: z.string(),
  childId: z.string(),
  label: z.string(),
  platform: z.enum(["android", "ios", "web"]),
  lastSeenAt: z.string().nullable(),
  battery: z.number().int().nullable(),
  isCharging: z.boolean().nullable(),
  currentApp: z.string().nullable(),
  network: z.string().nullable(),
  createdAt: z.string(),
});
export type Device = z.infer<typeof Device>;

export const CreateChildInput = z.object({
  name: z.string().min(1).max(80),
  birthYear: z.number().int().min(1990).max(2030).optional(),
});
export type CreateChildInput = z.infer<typeof CreateChildInput>;

// ---------- pairing ----------

export const PairingStartInput = z.object({
  childId: z.string(),
});
export type PairingStartInput = z.infer<typeof PairingStartInput>;

export const PairingStartResult = z.object({
  code: z.string().length(6),
  expiresAt: z.string(),
});
export type PairingStartResult = z.infer<typeof PairingStartResult>;

export const PairingCompleteInput = z.object({
  code: z.string().length(6),
  label: z.string().min(1).max(60),
  platform: z.enum(["android", "ios", "web"]).default("web"),
});
export type PairingCompleteInput = z.infer<typeof PairingCompleteInput>;

export const PairingCompleteResult = z.object({
  device: Device,
  deviceToken: z.string(),
});
export type PairingCompleteResult = z.infer<typeof PairingCompleteResult>;

// ---------- policy ----------

export const Geofence = z.object({
  id: z.string(),
  name: z.string(),
  lat: z.number(),
  lng: z.number(),
  radiusM: z.number().int().positive(),
  color: z.string().nullable().optional(),
});
export type Geofence = z.infer<typeof Geofence>;

export const AppRule = z.object({
  id: z.string(),
  pkg: z.string(),
  label: z.string(),
  state: z.enum(["ALLOW", "BLOCK", "TIME_LIMIT", "SCHEDULE_ONLY"]),
  minutes: z.number().int().nullable(),
});
export type AppRule = z.infer<typeof AppRule>;

export const WebCategory = z.enum([
  "adult",
  "gambling",
  "social",
  "gaming",
  "streaming",
  "news",
  "drugs",
  "weapons",
  "violence",
]);
export type WebCategory = z.infer<typeof WebCategory>;

export const Policy = z.object({
  childId: z.string(),
  dailyMinutes: z.number().int().min(0).max(1440),
  bedtimeStart: z.string(), // "HH:mm"
  bedtimeEnd: z.string(),
  studyStart: z.string().nullable(),
  studyEnd: z.string().nullable(),
  webCategories: z.record(z.string(), z.boolean()),
  blockedUrls: z.array(z.string()),
  allowedUrls: z.array(z.string()),
  keywords: z.array(z.string()),
  safeSearch: z.boolean(),
  youtubeRestricted: z.boolean(),
  speedAlertKmh: z.number().int().min(0).max(300),
  batteryAlertPct: z.number().int().min(0).max(100),
  /** Server-computed: union of customBlocked + domains of enabled categories. */
  resolvedBlockedDomains: z.array(z.string()),
  geofences: z.array(Geofence),
  appRules: z.array(AppRule),
});
export type Policy = z.infer<typeof Policy>;

export const PolicyUpdateInput = Policy.omit({
  childId: true,
  geofences: true,
  appRules: true,
  resolvedBlockedDomains: true,
}).partial();
export type PolicyUpdateInput = z.infer<typeof PolicyUpdateInput>;

export const GeofenceCreateInput = Geofence.omit({ id: true });
export type GeofenceCreateInput = z.infer<typeof GeofenceCreateInput>;

export const WebHit = z.object({
  id: z.string(),
  childId: z.string(),
  deviceId: z.string(),
  host: z.string(),
  action: z.enum(["block", "allow"]),
  reason: z.string().nullable(),
  createdAt: z.string(),
});
export type WebHit = z.infer<typeof WebHit>;

export const WebHitListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(500).default(100),
  cursor: z.string().optional(),
  action: z.enum(["block", "allow"]).optional(),
});
export type WebHitListQuery = z.infer<typeof WebHitListQuery>;

// ---------- events ----------

export const EventKind = z.enum([
  "heartbeat",
  "location",
  "foreground",
  "block",
  "unlock",
  "sos",
  "webhit",
  "notif",
  "install",
  "uninstall",
  "tamper",
  "snapshot",
  "mirror.start",
  "mirror.end",
  "speed",
  "low-battery",
  "geofence.enter",
  "geofence.exit",
]);
export type EventKind = z.infer<typeof EventKind>;

export const Severity = z.enum(["info", "warn", "critical"]);
export type Severity = z.infer<typeof Severity>;

export const Event = z.object({
  id: z.string(),
  deviceId: z.string(),
  kind: EventKind,
  payload: z.record(z.unknown()),
  severity: Severity,
  createdAt: z.string(),
});
export type Event = z.infer<typeof Event>;

export const EventInput = z.object({
  kind: EventKind,
  payload: z.record(z.unknown()),
  severity: Severity.optional(),
});
export type EventInput = z.infer<typeof EventInput>;

// ---------- realtime / commands ----------

export const Heartbeat = z.object({
  battery: z.number().int().min(0).max(100).nullable(),
  charging: z.boolean().nullable(),
  currentApp: z.string().nullable(),
  network: z.string().nullable(),
  ts: z.number().int(),
});
export type Heartbeat = z.infer<typeof Heartbeat>;

export const CommandKind = z.enum([
  "lock",
  "unlock",
  "refreshPolicy",
  "ring",
  "snapshot",
  "mirror.start",
  "mirror.end",
  "reboot",
]);
export type CommandKind = z.infer<typeof CommandKind>;

export const Command = z.object({
  kind: CommandKind,
  payload: z.record(z.unknown()).optional(),
  issuedAt: z.string(),
  issuedBy: z.string(),
});
export type Command = z.infer<typeof Command>;

// ---------- realtime envelopes ----------

export interface ServerToParentEvents {
  "device.update": (
    payload: { deviceId: string } & Partial<
      Pick<Device, "battery" | "isCharging" | "currentApp" | "lastSeenAt" | "network">
    >,
  ) => void;
  event: (event: Event) => void;
  alert: (payload: { severity: Severity; title: string; text: string; deviceId: string }) => void;
  "policy.updated": (payload: { childId: string }) => void;
}

export interface ServerToChildEvents {
  command: (cmd: Command) => void;
  "policy.updated": (policy: Policy) => void;
}

export interface ChildToServerEvents {
  heartbeat: (hb: Heartbeat) => void;
  event: (input: EventInput) => void;
}

export interface ParentToServerEvents {
  // reserved for future
  "command.issue": (input: { deviceId: string; cmd: Command }) => void;
}

// ---------- helpers ----------

export const HHMM = z.string().regex(/^\d{2}:\d{2}$/);
