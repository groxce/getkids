import { prisma } from "./db.js";
import { emitFamilyAlert } from "./realtime.js";

export type NotificationTopic =
  | "geofence"
  | "lowBattery"
  | "sos"
  | "webBlock"
  | "screenTime"
  | "request"
  | "chat";

export interface NotifyInput {
  familyId: string;
  parentId?: string | null;
  topic: NotificationTopic;
  title: string;
  body: string;
  severity?: "info" | "warn" | "critical";
  payload?: Record<string, unknown>;
}

/**
 * Fan out a notification: persist to DB, then dispatch to enabled channels
 * for each parent in the family. Push/email/SMS adapters are stubs that
 * log to console — wire real provider keys (FCM, SES, Twilio, etc.) in
 * push/email/sms.ts to activate.
 */
export async function notifyFamily(input: NotifyInput): Promise<void> {
  const channels: string[] = ["in_app"];
  await prisma.notification.create({
    data: {
      familyId: input.familyId,
      parentId: input.parentId ?? null,
      topic: input.topic,
      title: input.title,
      body: input.body,
      payloadJson: JSON.stringify(input.payload ?? {}),
      channels: channels.join(","),
    },
  });

  // Real-time in-app: piggyback on the existing alert socket so parent UI
  // gets the notification immediately without polling.
  emitFamilyAlert(input.familyId, {
    severity: input.severity ?? "info",
    title: input.title,
    text: input.body,
  });

  const parents = await prisma.parentMembership.findMany({
    where: { familyId: input.familyId, ...(input.parentId ? { parentId: input.parentId } : {}) },
    include: { parent: true },
  });

  await Promise.all(
    parents.map(async (m) => {
      const pref = await prisma.notificationPref.findUnique({ where: { parentId: m.parentId } });
      const topics = pref ? safeJson<Record<string, boolean>>(pref.topicsJson, {}) : {};
      // Default topics on if no prefs row exists yet.
      const topicEnabled = topics[input.topic] ?? true;
      if (!topicEnabled) return;
      if (pref && inQuietHours(pref.quietHoursStart, pref.quietHoursEnd) && input.severity !== "critical") {
        return;
      }

      if (!pref || pref.pushEnabled) {
        await sendPush({ parent: m.parent, ...input }).catch((e) => warn("push", e));
      }
      if (pref?.emailEnabled && pref.emailAddress) {
        await sendEmail({ to: pref.emailAddress, ...input }).catch((e) => warn("email", e));
      }
      if (pref?.smsEnabled && pref.smsNumber) {
        await sendSms({ to: pref.smsNumber, ...input }).catch((e) => warn("sms", e));
      }
    }),
  );
}

function warn(channel: string, e: unknown): void {
  // eslint-disable-next-line no-console
  console.warn(`[notifier] ${channel} send failed:`, e);
}

function safeJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function inQuietHours(start: string | null, end: string | null): boolean {
  if (!start || !end) return false;
  const now = new Date();
  const m = now.getUTCHours() * 60 + now.getUTCMinutes();
  const s = parseHHMM(start);
  const e = parseHHMM(end);
  if (s == null || e == null) return false;
  if (s <= e) return m >= s && m < e;
  return m >= s || m < e;
}

function parseHHMM(v: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(v);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

// --- channel adapters (stubs; wire real providers in production) ---

async function sendPush(args: {
  parent: { id: string; email: string };
  topic: NotificationTopic;
  title: string;
  body: string;
}): Promise<void> {
  // TODO(prod): replace with FCM HTTP v1 / APNs HTTP/2.
  // eslint-disable-next-line no-console
  console.info(`[notifier:push] -> ${args.parent.email} [${args.topic}] ${args.title}: ${args.body}`);
}

async function sendEmail(args: {
  to: string;
  topic: NotificationTopic;
  title: string;
  body: string;
}): Promise<void> {
  // TODO(prod): replace with SES / Resend / Postmark / SMTP.
  // eslint-disable-next-line no-console
  console.info(`[notifier:email] -> ${args.to} [${args.topic}] ${args.title}: ${args.body}`);
}

async function sendSms(args: {
  to: string;
  topic: NotificationTopic;
  title: string;
  body: string;
}): Promise<void> {
  // TODO(prod): replace with Twilio / Vonage / Telkomsel API.
  // eslint-disable-next-line no-console
  console.info(`[notifier:sms] -> ${args.to} [${args.topic}] ${args.title}: ${args.body}`);
}
