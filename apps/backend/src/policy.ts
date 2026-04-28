import type { Policy as DbPolicy, Geofence as DbGeofence, AppRule as DbAppRule } from "@prisma/client";
import type { Policy } from "@getkids/shared";
import { resolveBlockedDomains } from "./web-categories.js";

export function serializePolicy(
  p: DbPolicy & { geofences: DbGeofence[]; appRules: DbAppRule[] },
): Policy {
  const webCategories = safeJson(p.webCategoriesJson, {}) as Record<string, boolean>;
  const blockedUrls = safeJson(p.blockedUrlsJson, []) as string[];
  const allowedUrls = safeJson(p.allowedUrlsJson, []) as string[];
  const keywords = safeJson(p.keywordsJson, []) as string[];
  return {
    childId: p.childId,
    dailyMinutes: p.dailyMinutes,
    bedtimeStart: p.bedtimeStart,
    bedtimeEnd: p.bedtimeEnd,
    studyStart: p.studyStart,
    studyEnd: p.studyEnd,
    webCategories,
    blockedUrls,
    allowedUrls,
    keywords,
    safeSearch: p.safeSearch,
    youtubeRestricted: p.youtubeRestricted,
    speedAlertKmh: p.speedAlertKmh,
    batteryAlertPct: p.batteryAlertPct,
    resolvedBlockedDomains: resolveBlockedDomains({
      webCategories,
      customBlocked: blockedUrls,
    }),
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
