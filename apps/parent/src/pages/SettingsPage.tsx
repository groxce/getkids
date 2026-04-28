import { useEffect, useState } from "react";
import { api, type NotificationPrefs } from "../api";
import { useStore } from "../store";

const TOPICS: Array<{ id: keyof NotificationPrefs["topics"] | string; label: string }> = [
  { id: "geofence", label: "Geofence enter / exit" },
  { id: "lowBattery", label: "Low battery on device" },
  { id: "sos", label: "SOS button pressed" },
  { id: "webBlock", label: "Web filter blocks" },
  { id: "screenTime", label: "Screen-time limits hit" },
  { id: "request", label: "Child time requests" },
  { id: "chat", label: "Chat messages" },
];

export function SettingsPage() {
  const token = useStore((s) => s.accessToken)!;
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void api.getNotificationPrefs(token).then((r) => setPrefs(r.prefs));
  }, [token]);

  async function save() {
    if (!prefs) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.updateNotificationPrefs(token, prefs);
      setPrefs(r.prefs);
      setMsg("Saved");
    } catch (e) {
      setMsg(`Save failed: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  if (!prefs) return <div className="p-6">Loading…</div>;

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-semibold">Notification settings</h1>

      <section className="bg-white border rounded p-4 space-y-3">
        <h2 className="text-lg font-semibold">Channels</h2>
        <p className="text-xs text-slate-500">
          In-app alerts are always on. Push, email, and SMS adapters are stubs in this build —
          they log to the backend console. Wire real provider keys in
          <code className="mx-1">apps/backend/src/notifier.ts</code>
          to dispatch live.
        </p>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={prefs.pushEnabled}
            onChange={(e) => setPrefs({ ...prefs, pushEnabled: e.target.checked })}
          />
          Push notifications (FCM / APNs)
        </label>
        <div className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={prefs.emailEnabled}
            onChange={(e) => setPrefs({ ...prefs, emailEnabled: e.target.checked })}
          />
          <span>Email</span>
          <input
            type="email"
            value={prefs.emailAddress ?? ""}
            onChange={(e) => setPrefs({ ...prefs, emailAddress: e.target.value || null })}
            placeholder="parent@example.com"
            className="border rounded px-2 py-1 text-sm flex-1"
          />
        </div>
        <div className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={prefs.smsEnabled}
            onChange={(e) => setPrefs({ ...prefs, smsEnabled: e.target.checked })}
          />
          <span>SMS</span>
          <input
            type="tel"
            value={prefs.smsNumber ?? ""}
            onChange={(e) => setPrefs({ ...prefs, smsNumber: e.target.value || null })}
            placeholder="+62812..."
            className="border rounded px-2 py-1 text-sm flex-1"
          />
        </div>
      </section>

      <section className="bg-white border rounded p-4 space-y-2">
        <h2 className="text-lg font-semibold">Topics</h2>
        {TOPICS.map((t) => (
          <label key={t.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={prefs.topics[t.id as string] ?? true}
              onChange={(e) =>
                setPrefs({
                  ...prefs,
                  topics: { ...prefs.topics, [t.id]: e.target.checked },
                })
              }
            />
            {t.label}
          </label>
        ))}
      </section>

      <section className="bg-white border rounded p-4 space-y-2">
        <h2 className="text-lg font-semibold">Quiet hours (UTC)</h2>
        <p className="text-xs text-slate-500">
          During quiet hours, only critical (SOS) notifications fire. Leave blank to disable.
        </p>
        <div className="flex gap-3 text-sm">
          <label>
            From
            <input
              type="time"
              value={prefs.quietHoursStart ?? ""}
              onChange={(e) =>
                setPrefs({ ...prefs, quietHoursStart: e.target.value || null })
              }
              className="block border rounded px-2 py-1"
            />
          </label>
          <label>
            To
            <input
              type="time"
              value={prefs.quietHoursEnd ?? ""}
              onChange={(e) =>
                setPrefs({ ...prefs, quietHoursEnd: e.target.value || null })
              }
              className="block border rounded px-2 py-1"
            />
          </label>
        </div>
      </section>

      <div className="flex items-center gap-2">
        <button
          onClick={() => void save()}
          disabled={busy}
          className="px-3 py-2 bg-slate-800 text-white rounded text-sm"
        >
          {busy ? "Saving…" : "Save"}
        </button>
        {msg && <span className="text-xs text-emerald-700">{msg}</span>}
      </div>
    </div>
  );
}
