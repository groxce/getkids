import { prisma } from "./db.js";

export interface RetentionPolicy {
  /** Days to keep raw foreground events. Older rows are deleted. */
  eventDays: number;
  /** Days to keep web-hit log entries. */
  webHitDays: number;
  /** Days to keep notification history visible to parents. */
  notificationDays: number;
  /** Days to keep audit log entries. */
  auditDays: number;
  /** Days to keep resolved time-requests (pending requests are kept indefinitely). */
  resolvedTimeRequestDays: number;
}

export const DEFAULT_RETENTION: RetentionPolicy = {
  eventDays: 90,
  webHitDays: 90,
  notificationDays: 60,
  auditDays: 365,
  resolvedTimeRequestDays: 30,
};

export interface RetentionResult {
  events: number;
  webhits: number;
  notifications: number;
  audit: number;
  timeRequests: number;
  expiredPasswordResets: number;
  expiredPairing: number;
  revokedRefresh: number;
}

/** Delete rows older than the configured retention windows. Idempotent and safe to run on a cron. */
export async function runRetention(
  policy: RetentionPolicy = DEFAULT_RETENTION,
): Promise<RetentionResult> {
  const now = Date.now();
  const cutoff = (days: number) => new Date(now - days * 24 * 60 * 60 * 1000);

  const [events, webhits, notifications, audit, timeRequests, pwReset, pairing, refresh] =
    await Promise.all([
      prisma.event.deleteMany({ where: { createdAt: { lt: cutoff(policy.eventDays) } } }),
      prisma.webHit.deleteMany({ where: { createdAt: { lt: cutoff(policy.webHitDays) } } }),
      prisma.notification.deleteMany({
        where: { createdAt: { lt: cutoff(policy.notificationDays) } },
      }),
      prisma.auditLog.deleteMany({ where: { createdAt: { lt: cutoff(policy.auditDays) } } }),
      prisma.timeRequest.deleteMany({
        where: {
          status: { in: ["approved", "denied", "expired"] },
          decidedAt: { lt: cutoff(policy.resolvedTimeRequestDays) },
        },
      }),
      prisma.passwordResetToken.deleteMany({
        where: {
          OR: [
            { usedAt: { not: null } },
            { expiresAt: { lt: new Date(now) } },
          ],
        },
      }),
      prisma.pairingCode.deleteMany({
        where: {
          OR: [
            { consumedAt: { not: null } },
            { expiresAt: { lt: new Date(now) } },
          ],
        },
      }),
      prisma.refreshToken.deleteMany({
        where: {
          OR: [
            { revokedAt: { lt: cutoff(7) } },
            { expiresAt: { lt: new Date(now) } },
          ],
        },
      }),
    ]);

  return {
    events: events.count,
    webhits: webhits.count,
    notifications: notifications.count,
    audit: audit.count,
    timeRequests: timeRequests.count,
    expiredPasswordResets: pwReset.count,
    expiredPairing: pairing.count,
    revokedRefresh: refresh.count,
  };
}

let timer: NodeJS.Timeout | null = null;

/** Schedule retention to run every 24 hours. Call once on app startup. */
export function startRetentionScheduler(intervalHours = 24): void {
  if (timer) return;
  // Run shortly after startup so a fresh deploy purges expired tokens immediately,
  // then on the configured cadence.
  setTimeout(() => {
    void runRetention()
      .then((r) => {
        // eslint-disable-next-line no-console
        console.info("[retention] initial sweep:", r);
      })
      .catch((e) => {
        // eslint-disable-next-line no-console
        console.warn("[retention] initial sweep failed:", e);
      });
  }, 30_000).unref();
  timer = setInterval(
    () => {
      void runRetention()
        .then((r) => {
          // eslint-disable-next-line no-console
          console.info("[retention] periodic sweep:", r);
        })
        .catch((e) => {
          // eslint-disable-next-line no-console
          console.warn("[retention] periodic sweep failed:", e);
        });
    },
    intervalHours * 60 * 60 * 1000,
  );
  timer.unref();
}
