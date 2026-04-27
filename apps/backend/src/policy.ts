import type { Policy as DbPolicy, Geofence as DbGeofence, AppRule as DbAppRule } from "@prisma/client";
import type { Policy } from "@getkids/shared";

export function serializePolicy(
  p: DbPolicy & { geofences: DbGeofence[]; appRules: DbAppRule[] },
): Policy {
  return {
    childId: p.childId,
    dailyMinutes: p.dailyMinutes,
    bedtimeStart: p.bedtimeStart,
    bedtimeEnd: p.bedtimeEnd,
    studyStart: p.studyStart,
    studyEnd: p.studyEnd,
    webCategories: safeJson(p.webCategoriesJson, {}) as Record<string, boolean>,
    blockedUrls: safeJson(p.blockedUrlsJson, []) as string[],
    allowedUrls: safeJson(p.allowedUrlsJson, []) as string[],
    keywords: safeJson(p.keywordsJson, []) as string[],
    speedAlertKmh: p.speedAlertKmh,
    batteryAlertPct: p.batteryAlertPct,
    geofences: p.geofences.map((g) => ({
      id: g.id,
      name: g.name,
      lat: g.lat,
      lng: g.lng,
      radiusM: g.radiusM,
      color: g.color,
    })),
    appRules: p.appRules.map((r) => ({
      id: r.id,
      pkg: r.pkg,
      label: r.label,
      state: r.state as "ALLOW" | "BLOCK" | "TIME_LIMIT" | "SCHEDULE_ONLY",
      minutes: r.minutes,
    })),
  };
}

function safeJson(raw: string, fallback: unknown): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
