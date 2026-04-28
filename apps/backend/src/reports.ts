import { prisma } from "./db.js";

export interface UsageReport {
  childId: string;
  start: string; // ISO date
  end: string;
  totalActiveMinutes: number;
  perDay: Array<{ date: string; activeMinutes: number; events: number }>;
  perApp: Array<{ pkg: string; events: number; activeMinutes: number }>;
  webHits: { total: number; blocked: number; allowed: number; topHosts: Array<{ host: string; count: number }> };
  heatmap: number[][]; // 7 rows (Mon..Sun) × 24 cols (hour); each cell = active minutes
}

export async function buildUsageReport(opts: {
  childId: string;
  start: Date;
  end: Date;
}): Promise<UsageReport> {
  const { childId, start, end } = opts;

  const devices = await prisma.device.findMany({
    where: { childId },
    select: { id: true },
  });
  const deviceIds = devices.map((d) => d.id);

  const fgEvents = deviceIds.length
    ? await prisma.event.findMany({
        where: {
          deviceId: { in: deviceIds },
          kind: "foreground",
          createdAt: { gte: start, lte: end },
        },
        orderBy: { createdAt: "asc" },
        select: { id: true, createdAt: true, payloadJson: true },
      })
    : [];

  const webHits = await prisma.webHit.findMany({
    where: {
      childId,
      createdAt: { gte: start, lte: end },
    },
    select: { host: true, action: true },
  });

  // Bucket foreground events by minute → distinct active minutes.
  const minuteSet = new Set<number>();
  const perDayMap = new Map<string, { activeMinutes: Set<number>; events: number }>();
  const perAppMap = new Map<string, { events: number; minuteSet: Set<number> }>();
  const heatmap: number[][] = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
  const heatmapMinutes: Array<Array<Set<number>>> = Array.from({ length: 7 }, () =>
    Array.from({ length: 24 }, () => new Set<number>()),
  );

  for (const e of fgEvents) {
    const t = e.createdAt.getTime();
    const minute = Math.floor(t / 60_000);
    minuteSet.add(minute);

    const isoDate = e.createdAt.toISOString().slice(0, 10);
    let dayBucket = perDayMap.get(isoDate);
    if (!dayBucket) {
      dayBucket = { activeMinutes: new Set(), events: 0 };
      perDayMap.set(isoDate, dayBucket);
    }
    dayBucket.activeMinutes.add(minute);
    dayBucket.events += 1;

    let pkg = "unknown";
    try {
      const p = JSON.parse(e.payloadJson) as { app?: string };
      if (typeof p.app === "string") pkg = p.app;
    } catch {
      // ignore
    }
    let appBucket = perAppMap.get(pkg);
    if (!appBucket) {
      appBucket = { events: 0, minuteSet: new Set() };
      perAppMap.set(pkg, appBucket);
    }
    appBucket.events += 1;
    appBucket.minuteSet.add(minute);

    const dow = (e.createdAt.getUTCDay() + 6) % 7; // 0 = Mon
    const hour = e.createdAt.getUTCHours();
    heatmapMinutes[dow]![hour]!.add(minute);
  }

  for (let d = 0; d < 7; d++) {
    for (let h = 0; h < 24; h++) {
      heatmap[d]![h] = heatmapMinutes[d]![h]!.size;
    }
  }

  const hostCount = new Map<string, number>();
  let blocked = 0;
  let allowed = 0;
  for (const w of webHits) {
    if (w.action === "block") blocked += 1;
    else allowed += 1;
    hostCount.set(w.host, (hostCount.get(w.host) ?? 0) + 1);
  }
  const topHosts = Array.from(hostCount.entries())
    .map(([host, count]) => ({ host, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  const perDay = Array.from(perDayMap.entries())
    .map(([date, b]) => ({ date, activeMinutes: b.activeMinutes.size, events: b.events }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const perApp = Array.from(perAppMap.entries())
    .map(([pkg, b]) => ({ pkg, events: b.events, activeMinutes: b.minuteSet.size }))
    .sort((a, b) => b.activeMinutes - a.activeMinutes)
    .slice(0, 50);

  return {
    childId,
    start: start.toISOString(),
    end: end.toISOString(),
    totalActiveMinutes: minuteSet.size,
    perDay,
    perApp,
    webHits: { total: webHits.length, blocked, allowed, topHosts },
    heatmap,
  };
}

export function reportToCsv(r: UsageReport): string {
  const lines: string[] = [];
  lines.push(`# GetKids usage report`);
  lines.push(`# child=${r.childId}`);
  lines.push(`# range=${r.start},${r.end}`);
  lines.push(`# total_active_minutes=${r.totalActiveMinutes}`);
  lines.push(``);
  lines.push(`section,key,value1,value2`);
  for (const d of r.perDay) {
    lines.push(`day,${d.date},${d.activeMinutes},${d.events}`);
  }
  for (const a of r.perApp) {
    lines.push(`app,${csvSafe(a.pkg)},${a.activeMinutes},${a.events}`);
  }
  lines.push(`web,total,${r.webHits.total},`);
  lines.push(`web,blocked,${r.webHits.blocked},`);
  lines.push(`web,allowed,${r.webHits.allowed},`);
  for (const h of r.webHits.topHosts) {
    lines.push(`webhost,${csvSafe(h.host)},${h.count},`);
  }
  for (let d = 0; d < 7; d++) {
    for (let h = 0; h < 24; h++) {
      lines.push(`heatmap,${d},${h},${r.heatmap[d]![h]}`);
    }
  }
  return lines.join("\n");
}

function csvSafe(v: string): string {
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}
