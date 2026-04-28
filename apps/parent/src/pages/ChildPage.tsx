import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Circle, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { api } from "../api";
import { useStore } from "../store";
import { WebFilterSection } from "../components/WebFilterSection";
import { EngagementSection } from "../components/EngagementSection";
import type { Event, Geofence, Policy } from "@getkids/shared";

// fix default marker icon (vite + leaflet)
const DefaultIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

export function ChildPage() {
  const { childId = "" } = useParams();
  const token = useStore((s) => s.accessToken)!;
  const children = useStore((s) => s.children);
  const events = useStore((s) => s.events);
  const setChildren = useStore((s) => s.setChildren);

  const [policy, setPolicy] = useState<Policy | null>(null);
  const [policyDraft, setPolicyDraft] = useState<{
    dailyMinutes: number;
    bedtimeStart: string;
    bedtimeEnd: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const child = useMemo(() => children.find((c) => c.id === childId) ?? null, [children, childId]);
  const device = child?.devices[0] ?? null;

  const refresh = async () => {
    const r = await api.listChildren(token);
    setChildren(r.children);
    const c = r.children.find((c) => c.id === childId);
    if (c?.policy) {
      setPolicy(c.policy);
      setPolicyDraft({
        dailyMinutes: c.policy.dailyMinutes,
        bedtimeStart: c.policy.bedtimeStart,
        bedtimeEnd: c.policy.bedtimeEnd,
      });
    }
  };

  useEffect(() => {
    void refresh();
     
  }, [childId, token]);

  const childEvents = events.filter((e) =>
    child?.devices.some((d) => d.id === e.deviceId),
  );

  const lastLocation = childEvents.find((e) => e.kind === "location") as
    | (Event & { payload: { lat: number; lng: number } })
    | undefined;

  if (!child) return <div className="p-6">Loading…</div>;

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="flex items-baseline justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{child.name}</h1>
          <p className="text-sm text-slate-600">
            {child.devices.length} device{child.devices.length === 1 ? "" : "s"}
          </p>
        </div>
        <Link
          to={`/children/${child.id}/reports`}
          className="px-3 py-2 rounded border text-sm"
        >
          Reports →
        </Link>
      </div>

      {device ? (
        <section className="bg-white border rounded p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">{device.label}</div>
              <div className="text-xs text-slate-500">
                {device.platform} ·{" "}
                {device.lastSeenAt ? `seen ${new Date(device.lastSeenAt).toLocaleTimeString()}` : "offline"}
              </div>
            </div>
            <div className="text-right text-sm">
              <div>{device.battery !== null ? `${device.battery}% ${device.isCharging ? "⚡" : ""}` : "—"}</div>
              <div className="text-slate-500">{device.currentApp ?? "idle"}</div>
              <div className="text-slate-500">{device.network ?? "—"}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <button
              disabled={busy}
              className="px-3 py-1 rounded bg-red-600 text-white text-sm disabled:opacity-50"
              onClick={async () => {
                setBusy(true);
                setMsg(null);
                try {
                  await api.command(token, device.id, "lock");
                  setMsg("Lock command sent.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Lock now
            </button>
            <button
              disabled={busy}
              className="px-3 py-1 rounded bg-emerald-600 text-white text-sm disabled:opacity-50"
              onClick={async () => {
                setBusy(true);
                setMsg(null);
                try {
                  await api.command(token, device.id, "unlock");
                  setMsg("Unlock command sent.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Unlock
            </button>
            <button
              disabled={busy}
              className="px-3 py-1 rounded bg-slate-700 text-white text-sm disabled:opacity-50"
              onClick={async () => {
                setBusy(true);
                setMsg(null);
                try {
                  await api.command(token, device.id, "ring");
                  setMsg("Ring command sent.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Ring (find phone)
            </button>
            <button
              disabled={busy}
              className="px-3 py-1 rounded bg-slate-700 text-white text-sm disabled:opacity-50"
              onClick={async () => {
                setBusy(true);
                setMsg(null);
                try {
                  await api.command(token, device.id, "refreshPolicy");
                  setMsg("Refresh-policy command sent.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Refresh policy
            </button>
          </div>
          {msg && <p className="text-xs text-emerald-700">{msg}</p>}
        </section>
      ) : (
        <p className="text-sm text-slate-600">
          No device paired yet. Use the dashboard to generate a pairing code.
        </p>
      )}

      {policy && policyDraft && (
        <section className="bg-white border rounded p-4 space-y-3">
          <h2 className="text-lg font-semibold">Screen-time policy</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="text-sm">
              Daily quota (minutes)
              <input
                type="number"
                min={0}
                max={1440}
                value={policyDraft.dailyMinutes}
                onChange={(e) =>
                  setPolicyDraft({ ...policyDraft, dailyMinutes: Number(e.target.value) })
                }
                className="mt-1 w-full border rounded px-3 py-2"
              />
            </label>
            <label className="text-sm">
              Bedtime start
              <input
                type="time"
                value={policyDraft.bedtimeStart}
                onChange={(e) => setPolicyDraft({ ...policyDraft, bedtimeStart: e.target.value })}
                className="mt-1 w-full border rounded px-3 py-2"
              />
            </label>
            <label className="text-sm">
              Bedtime end
              <input
                type="time"
                value={policyDraft.bedtimeEnd}
                onChange={(e) => setPolicyDraft({ ...policyDraft, bedtimeEnd: e.target.value })}
                className="mt-1 w-full border rounded px-3 py-2"
              />
            </label>
          </div>
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await api.updatePolicy(token, child.id, policyDraft);
                setPolicy(r.policy);
                setMsg("Policy saved.");
              } finally {
                setBusy(false);
              }
            }}
            className="px-3 py-2 bg-slate-800 text-white rounded text-sm disabled:opacity-50"
          >
            Save policy
          </button>
        </section>
      )}

      <section className="bg-white border rounded p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Map &amp; geofences</h2>
          <span className="text-xs text-slate-500">Click the map to drop a 200 m geofence.</span>
        </div>
        <div className="h-80">
          <MapContainer
            center={lastLocation ? [lastLocation.payload.lat, lastLocation.payload.lng] : [-6.2, 106.8]}
            zoom={13}
            style={{ height: "100%", width: "100%" }}
          >
            <TileLayer
              attribution='&copy; <a href="https://osm.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {lastLocation && (
              <Marker position={[lastLocation.payload.lat, lastLocation.payload.lng]} />
            )}
            {(policy?.geofences ?? []).map((g) => (
              <Circle
                key={g.id}
                center={[g.lat, g.lng]}
                radius={g.radiusM}
                pathOptions={{ color: g.color ?? "#0f766e" }}
              />
            ))}
            <ClickToAdd
              onAdd={async (lat, lng) => {
                const name = prompt("Geofence name", "Home");
                if (!name) return;
                await api.addGeofence(token, child.id, { name, lat, lng, radiusM: 200 });
                await refresh();
              }}
            />
          </MapContainer>
        </div>
        {policy && policy.geofences.length > 0 && (
          <ul className="text-sm space-y-1">
            {policy.geofences.map((g: Geofence) => (
              <li key={g.id} className="flex items-center justify-between border-b py-1">
                <span>
                  <span className="font-medium">{g.name}</span>{" "}
                  <span className="text-slate-500">
                    {g.lat.toFixed(4)}, {g.lng.toFixed(4)} · {g.radiusM} m
                  </span>
                </span>
                <button
                  className="text-xs text-red-600"
                  onClick={async () => {
                    await api.deleteGeofence(token, child.id, g.id);
                    await refresh();
                  }}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <EngagementSection childId={child.id} childName={child.name} />

      {policy && (
        <WebFilterSection
          token={token}
          childId={child.id}
          policy={policy}
          onPolicyUpdated={(p) => setPolicy(p)}
        />
      )}

      <section className="bg-white border rounded p-4">
        <h2 className="text-lg font-semibold mb-2">Live activity</h2>
        {childEvents.length === 0 ? (
          <p className="text-sm text-slate-600">No events yet.</p>
        ) : (
          <ul className="text-sm divide-y">
            {childEvents.slice(0, 30).map((e) => (
              <li key={e.id} className="py-1 flex items-center justify-between">
                <span>
                  <span className="font-mono text-xs text-slate-500">
                    {new Date(e.createdAt).toLocaleTimeString()}
                  </span>{" "}
                  <span
                    className={
                      e.severity === "critical"
                        ? "text-red-700"
                        : e.severity === "warn"
                          ? "text-amber-700"
                          : "text-slate-700"
                    }
                  >
                    {e.kind}
                  </span>{" "}
                  <span className="text-slate-500">{summarize(e)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ClickToAdd({ onAdd }: { onAdd: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onAdd(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function summarize(e: Event): string {
  const p = e.payload as Record<string, unknown>;
  if (e.kind === "location") return `${(p.lat as number)?.toFixed(4)}, ${(p.lng as number)?.toFixed(4)}`;
  if (e.kind === "foreground") return String(p.app ?? "");
  if (e.kind === "geofence.enter" || e.kind === "geofence.exit") return String(p.name ?? "");
  if (e.kind === "sos") return "SOS pressed";
  return "";
}
