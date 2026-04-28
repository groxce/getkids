import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { API_URL } from "../api";
import { useStore } from "../store";

interface UsageReport {
  childId: string;
  start: string;
  end: string;
  totalActiveMinutes: number;
  perDay: Array<{ date: string; activeMinutes: number; events: number }>;
  perApp: Array<{ pkg: string; events: number; activeMinutes: number }>;
  webHits: {
    total: number;
    blocked: number;
    allowed: number;
    topHosts: Array<{ host: string; count: number }>;
  };
  heatmap: number[][];
}

const PRESETS: Array<{ id: "today" | "7d" | "30d"; label: string; days: number }> = [
  { id: "today", label: "Today", days: 1 },
  { id: "7d", label: "Last 7 days", days: 7 },
  { id: "30d", label: "Last 30 days", days: 30 },
];

export function ReportsPage() {
  const { childId = "" } = useParams();
  const token = useStore((s) => s.accessToken)!;
  const children = useStore((s) => s.children);
  const child = useMemo(() => children.find((c) => c.id === childId) ?? null, [children, childId]);

  const [preset, setPreset] = useState<"today" | "7d" | "30d" | "custom">("7d");
  const [start, setStart] = useState(() => isoDay(daysAgo(7)));
  const [end, setEnd] = useState(() => isoDay(new Date()));
  const [report, setReport] = useState<UsageReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (preset !== "custom") {
      const days = PRESETS.find((p) => p.id === preset)!.days;
      setStart(isoDay(daysAgo(days)));
      setEnd(isoDay(new Date()));
    }
  }, [preset]);

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const r = await fetch(
        `${API_URL}/api/reports/${childId}/usage?start=${start}&end=${end}T23:59:59`,
        { headers: { authorization: `Bearer ${token}` } },
      );
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setReport((await r.json()) as UsageReport);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (childId && token) void load();
     
  }, [childId, token, start, end]);

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="flex items-baseline justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Reports — {child?.name ?? "…"}</h1>
          <p className="text-sm text-slate-600">
            <Link to={`/children/${childId}`} className="underline">← Back to child</Link>
          </p>
        </div>
        <div className="space-x-2">
          <a
            className="px-3 py-2 rounded border text-sm"
            href={`${API_URL}/api/reports/${childId}/export?format=csv&start=${start}&end=${end}T23:59:59`}
            target="_blank"
            rel="noreferrer"
          >
            Export CSV
          </a>
          <a
            className="px-3 py-2 rounded border text-sm"
            href={`${API_URL}/api/reports/${childId}/export?format=json&start=${start}&end=${end}T23:59:59`}
            target="_blank"
            rel="noreferrer"
          >
            Export JSON
          </a>
          <button
            className="px-3 py-2 rounded bg-slate-800 text-white text-sm"
            onClick={() => window.print()}
          >
            Print / save PDF
          </button>
        </div>
      </div>

      <section className="bg-white border rounded p-4 print:border-0">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <div className="text-xs text-slate-500 mb-1">Preset</div>
            <div className="flex gap-1">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPreset(p.id)}
                  className={`px-2 py-1 rounded text-xs ${preset === p.id ? "bg-slate-800 text-white" : "bg-slate-100"}`}
                >
                  {p.label}
                </button>
              ))}
              <button
                onClick={() => setPreset("custom")}
                className={`px-2 py-1 rounded text-xs ${preset === "custom" ? "bg-slate-800 text-white" : "bg-slate-100"}`}
              >
                Custom
              </button>
            </div>
          </div>
          <label className="text-xs">
            Start
            <input
              type="date"
              value={start}
              onChange={(e) => {
                setPreset("custom");
                setStart(e.target.value);
              }}
              className="block border rounded px-2 py-1"
            />
          </label>
          <label className="text-xs">
            End
            <input
              type="date"
              value={end}
              onChange={(e) => {
                setPreset("custom");
                setEnd(e.target.value);
              }}
              className="block border rounded px-2 py-1"
            />
          </label>
          {loading && <span className="text-xs text-slate-500">Loading…</span>}
          {err && <span className="text-xs text-red-600">{err}</span>}
        </div>
      </section>

      {report && (
        <>
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Stat label="Active minutes" value={report.totalActiveMinutes.toString()} />
            <Stat label="Days reported" value={report.perDay.length.toString()} />
            <Stat label="Web hits" value={report.webHits.total.toString()} />
            <Stat label="Blocked" value={report.webHits.blocked.toString()} accent="rose" />
          </section>

          <section className="bg-white border rounded p-4">
            <h2 className="text-lg font-semibold mb-2">Daily totals (active minutes)</h2>
            <BarChart
              data={report.perDay.map((d) => ({ label: d.date.slice(5), value: d.activeMinutes }))}
            />
          </section>

          <section className="bg-white border rounded p-4">
            <h2 className="text-lg font-semibold mb-2">Top apps</h2>
            <table className="w-full text-sm">
              <thead className="text-xs text-slate-500 text-left">
                <tr>
                  <th className="py-1">App</th>
                  <th className="py-1">Active minutes</th>
                  <th className="py-1">Foreground events</th>
                </tr>
              </thead>
              <tbody>
                {report.perApp.slice(0, 15).map((a) => (
                  <tr key={a.pkg} className="border-t">
                    <td className="py-1 font-mono text-xs">{a.pkg}</td>
                    <td className="py-1">{a.activeMinutes}</td>
                    <td className="py-1">{a.events}</td>
                  </tr>
                ))}
                {report.perApp.length === 0 && (
                  <tr>
                    <td colSpan={3} className="py-2 text-xs text-slate-500">
                      No app activity in this range yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>

          <section className="bg-white border rounded p-4">
            <h2 className="text-lg font-semibold mb-2">Activity heatmap (UTC)</h2>
            <Heatmap data={report.heatmap} />
            <p className="text-xs text-slate-500 mt-2">
              Cells show distinct active minutes per hour-of-week. Darker = more activity.
            </p>
          </section>

          <section className="bg-white border rounded p-4">
            <h2 className="text-lg font-semibold mb-2">Top web hosts</h2>
            <ul className="text-sm divide-y">
              {report.webHits.topHosts.map((h) => (
                <li key={h.host} className="py-1 flex items-center justify-between">
                  <span className="font-mono text-xs">{h.host}</span>
                  <span className="text-slate-500">{h.count}</span>
                </li>
              ))}
              {report.webHits.topHosts.length === 0 && (
                <li className="text-xs text-slate-500 py-2">No web hits in this range.</li>
              )}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: "rose" }) {
  return (
    <div className={`bg-white border rounded p-3 ${accent === "rose" ? "border-rose-200" : ""}`}>
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`text-2xl font-semibold ${accent === "rose" ? "text-rose-700" : ""}`}>
        {value}
      </div>
    </div>
  );
}

function BarChart({ data }: { data: Array<{ label: string; value: number }> }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end gap-1 h-40">
      {data.length === 0 && (
        <div className="text-xs text-slate-500 self-center">No data</div>
      )}
      {data.map((d) => (
        <div key={d.label} className="flex flex-col items-center gap-1 flex-1 min-w-0">
          <div className="text-[10px] text-slate-700">{d.value}</div>
          <div
            className="bg-slate-800 w-full"
            style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value === 0 ? 0 : 2 }}
          />
          <div className="text-[10px] text-slate-500 truncate w-full text-center">{d.label}</div>
        </div>
      ))}
    </div>
  );
}

function Heatmap({ data }: { data: number[][] }) {
  const flat = data.flat();
  const max = Math.max(1, ...flat);
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return (
    <div className="overflow-auto">
      <table className="text-[10px]">
        <thead>
          <tr>
            <th></th>
            {Array.from({ length: 24 }, (_, h) => (
              <th key={h} className="px-0.5 text-slate-400 font-normal">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, di) => (
            <tr key={days[di]}>
              <td className="pr-2 text-slate-500">{days[di]}</td>
              {row.map((v, hi) => {
                const a = v / max;
                return (
                  <td key={hi}>
                    <div
                      title={`${days[di]} ${hi}:00 — ${v} min`}
                      className="w-4 h-4"
                      style={{ background: `rgba(15,23,42,${0.05 + a * 0.85})` }}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}
