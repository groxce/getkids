import { useEffect, useState } from "react";
import { API_URL } from "../api";

interface DashboardData {
  child: { id: string; name: string; familyName: string };
  device: {
    id: string;
    label: string;
    platform: string;
    lastSeenAt: string | null;
    battery: number | null;
  };
  last7Days: {
    foregroundEvents: number;
    webHitsLogged: number;
    notificationsSent: number;
    pendingTimeRequests: number;
  };
  policy: {
    dailyMinutes: number;
    bedtime: { start: string; end: string };
    appRulesCount: number;
    geofencesCount: number;
    safeSearch: boolean;
    youtubeRestricted: boolean;
  } | null;
  badges: { id: string; code: string; awardedAt: string }[];
  transparency: {
    whatWeCollect: string[];
    whatWeNeverCollect: string[];
    retentionDays: { events: number; webHits: number; notifications: number };
  };
}

export function PrivacyDashboard({ deviceToken }: { deviceToken: string }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/agent/privacy/dashboard`, {
          headers: { authorization: `Bearer ${deviceToken}` },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as DashboardData;
        if (!cancelled) setData(json);
      } catch (e) {
        if (!cancelled) setErr((e as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, deviceToken]);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="text-sm text-emerald-700 underline"
      >
        What does GetKids see about me? →
      </button>
    );
  }

  return (
    <section className="border border-emerald-200 bg-emerald-50 rounded p-4 space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="font-semibold text-emerald-900">Your privacy dashboard</h2>
          <p className="text-xs text-emerald-700">
            This is everything GetKids has on file about your device. Nothing here is
            hidden from you.
          </p>
        </div>
        <button
          onClick={() => setOpen(false)}
          className="text-xs text-emerald-700 underline"
        >
          Close
        </button>
      </div>

      {err && <p className="text-sm text-red-700">{err}</p>}
      {!data && !err && <p className="text-sm text-emerald-700">Loading…</p>}

      {data && (
        <>
          <div>
            <h3 className="text-sm font-semibold text-emerald-900">Your device</h3>
            <ul className="text-xs text-emerald-900 space-y-0.5 mt-1">
              <li>Name: {data.device.label}</li>
              <li>Platform: {data.device.platform}</li>
              <li>
                Last sync:{" "}
                {data.device.lastSeenAt
                  ? new Date(data.device.lastSeenAt).toLocaleString()
                  : "never"}
              </li>
              <li>
                Battery: {data.device.battery == null ? "—" : `${data.device.battery}%`}
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-emerald-900">
              Activity logged in the last 7 days
            </h3>
            <ul className="text-xs text-emerald-900 grid grid-cols-2 gap-1 mt-1">
              <li>Foreground events: {data.last7Days.foregroundEvents}</li>
              <li>Web hits: {data.last7Days.webHitsLogged}</li>
              <li>Notifications: {data.last7Days.notificationsSent}</li>
              <li>Pending time requests: {data.last7Days.pendingTimeRequests}</li>
            </ul>
          </div>

          {data.policy && (
            <div>
              <h3 className="text-sm font-semibold text-emerald-900">Active rules</h3>
              <ul className="text-xs text-emerald-900 space-y-0.5 mt-1">
                <li>Daily screen-time limit: {data.policy.dailyMinutes} minutes</li>
                <li>
                  Bedtime: {data.policy.bedtime.start} → {data.policy.bedtime.end}
                </li>
                <li>App rules: {data.policy.appRulesCount}</li>
                <li>Safe places: {data.policy.geofencesCount}</li>
                <li>SafeSearch: {data.policy.safeSearch ? "on" : "off"}</li>
                <li>
                  YouTube Restricted Mode: {data.policy.youtubeRestricted ? "on" : "off"}
                </li>
              </ul>
            </div>
          )}

          {data.badges.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-emerald-900">Badges earned</h3>
              <div className="flex flex-wrap gap-1 mt-1">
                {data.badges.map((b) => (
                  <span
                    key={b.id}
                    className="text-xs bg-amber-100 border border-amber-300 px-2 py-0.5 rounded"
                  >
                    {b.code}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <h3 className="text-sm font-semibold text-emerald-900">What we collect</h3>
            <ul className="text-xs text-emerald-900 list-disc list-inside mt-1">
              {data.transparency.whatWeCollect.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-red-900">What we NEVER collect</h3>
            <ul className="text-xs text-red-900 list-disc list-inside mt-1">
              {data.transparency.whatWeNeverCollect.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-emerald-700 italic">
            Old activity is automatically deleted: events &amp; web hits after{" "}
            {data.transparency.retentionDays.events} days, notifications after{" "}
            {data.transparency.retentionDays.notifications} days.
          </p>
        </>
      )}
    </section>
  );
}
