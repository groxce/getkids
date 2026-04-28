import { useEffect, useRef, useState } from "react";
import type { Command } from "@getkids/shared";
import { clearSession, fetchPolicy, loadSession, pair, saveSession } from "./api";
import { connectChildSocket, disconnectChildSocket } from "./socket";
import {
  AppMonitor,
  DeviceAdmin,
  GpsLocation,
  NotificationFeed,
  Supervision,
  WebFilter,
  isNative,
} from "./native/bridge";
import { PermissionsPanel } from "./native/PermissionsPanel";
import { EngagementPanel } from "./components/EngagementPanel";
import { PrivacyDashboard } from "./components/PrivacyDashboard";

const SAMPLE_APPS = ["com.youtube.android", "com.tiktok", "com.duolingo", "com.minecraft", "com.chrome"];

export function App() {
  const [session, setSession] = useState(() => loadSession());
  const [code, setCode] = useState("");
  const [label, setLabel] = useState(detectDeviceLabel());
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [battery, setBattery] = useState(86);
  const [charging, setCharging] = useState(false);
  const [currentApp, setCurrentApp] = useState<string>(SAMPLE_APPS[0]);
  const [streaming, setStreaming] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({ lat: -6.2, lng: 106.8 });
  const [locked, setLocked] = useState(false);
  const [lastCommand, setLastCommand] = useState<Command | null>(null);
  const [mirrorActive, setMirrorActive] = useState(false);
  const [snapshotFlash, setSnapshotFlash] = useState(false);

  const sender = useRef<{ heartbeat: (h: any) => void; event: (e: any) => void } | null>(null);

  async function applyPolicyFromServer() {
    if (!session) return;
    try {
      const policy = await fetchPolicy(session.deviceToken);
      if (isNative) {
        await Promise.all([
          AppMonitor.setBlockedApps({
            packages: policy.appRules.filter((r) => r.state === "BLOCK").map((r) => r.pkg),
          }),
          AppMonitor.setAllowedApps({
            packages: policy.appRules.filter((r) => r.state === "ALLOW").map((r) => r.pkg),
          }),
          AppMonitor.setBedtime({
            startMinuteOfDay: hhmmToMinutes(policy.bedtimeStart),
            endMinuteOfDay: hhmmToMinutes(policy.bedtimeEnd),
          }),
          AppMonitor.setDailyQuota({ minutes: policy.dailyMinutes }),
          WebFilter.setBlockedDomains({ domains: policy.resolvedBlockedDomains }),
          WebFilter.setAllowedDomains({ domains: policy.allowedUrls }),
        ]).catch(() => undefined);
      }
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn("applyPolicyFromServer failed:", e);
    }
  }

  useEffect(() => {
    if (!session) return;
    const conn = connectChildSocket(session.deviceToken, (cmd) => {
      setLastCommand(cmd);
      if (cmd.kind === "lock") {
        setLocked(true);
        if (isNative) {
          DeviceAdmin.lockNow().catch(() => {
            /* admin not granted; UI lock screen still renders */
          });
        }
      }
      if (cmd.kind === "unlock") {
        setLocked(false);
        if (isNative) {
          DeviceAdmin.unlock().catch(() => undefined);
        }
      }
      if (cmd.kind === "mirror.start") setMirrorActive(true);
      if (cmd.kind === "mirror.end") setMirrorActive(false);
      if (cmd.kind === "refreshPolicy") {
        void applyPolicyFromServer();
      }
      if (cmd.kind === "snapshot") {
        setSnapshotFlash(true);
        setTimeout(() => setSnapshotFlash(false), 1500);
      }
      if (cmd.kind === "ring") {
        try {
          const audio = new AudioContext();
          const o = audio.createOscillator();
          o.frequency.value = 880;
          o.connect(audio.destination);
          o.start();
          setTimeout(() => {
            o.stop();
            audio.close();
          }, 700);
        } catch {
          // sound not available; visual indicator below
        }
      }
    });
    sender.current = conn.send;
    return () => {
      disconnectChildSocket();
      sender.current = null;
    };
  }, [session]);

  // Native event bridge: forward Android-side events upstream as `event { kind: ... }`
  useEffect(() => {
    if (!session || !isNative) return;
    const handles: Array<{ remove: () => Promise<unknown> }> = [];
    void Supervision.start();
    AppMonitor.addListener("foreground", (e) => {
      setCurrentApp(e.packageName);
      sender.current?.event({ kind: "foreground", payload: { app: e.packageName } });
    }).then((h) => handles.push(h));
    AppMonitor.addListener("block", (e) => {
      sender.current?.event({ kind: "block", payload: { app: e.packageName }, severity: "info" });
    }).then((h) => handles.push(h));
    GpsLocation.addListener("location", (e) => {
      setCoords({ lat: e.lat, lng: e.lng });
      sender.current?.event({
        kind: "location",
        payload: { lat: e.lat, lng: e.lng, accuracy: e.accuracy, speed: e.speed },
      });
    }).then((h) => handles.push(h));
    NotificationFeed.addListener("notification", (e) => {
      sender.current?.event({
        kind: "notif",
        payload: {
          packageName: e.packageName,
          category: e.category,
          titleHash: e.titleHash,
          postTimeMs: e.postTimeMs,
        },
      });
    }).then((h) => handles.push(h));
    WebFilter.addListener("web.block", (e) => {
      sender.current?.event({ kind: "webhit", payload: { host: e.host, action: "block" }, severity: "info" });
    }).then((h) => handles.push(h));
    WebFilter.addListener("web.allow", (e) => {
      sender.current?.event({ kind: "webhit", payload: { host: e.host, action: "allow" } });
    }).then((h) => handles.push(h));
    GpsLocation.startStream({ intervalMs: 30_000 }).catch(() => undefined);
    void applyPolicyFromServer();
    return () => {
      void GpsLocation.stopStream();
      for (const h of handles) {
        void h.remove();
      }
    };
  }, [session]);

  // heartbeat loop
  useEffect(() => {
    if (!session) return;
    const tick = () =>
      sender.current?.heartbeat({
        battery,
        charging,
        currentApp,
        network: "wifi",
        ts: Date.now(),
      });
    tick();
    const id = setInterval(tick, 5000);
    return () => clearInterval(id);
  }, [session, battery, charging, currentApp]);

  // streaming events loop
  useEffect(() => {
    if (!session || !streaming) return;
    const id = setInterval(() => {
      // foreground app cycles
      const next = SAMPLE_APPS[Math.floor(Math.random() * SAMPLE_APPS.length)] ?? "com.unknown";
      setCurrentApp(next);
      sender.current?.event({ kind: "foreground", payload: { app: next } });
      // simulate small drift in position
      setCoords((c) => {
        const lat = c.lat + (Math.random() - 0.5) * 0.001;
        const lng = c.lng + (Math.random() - 0.5) * 0.001;
        sender.current?.event({ kind: "location", payload: { lat, lng } });
        return { lat, lng };
      });
      // battery drain
      setBattery((b) => Math.max(0, b - 1));
    }, 4000);
    return () => clearInterval(id);
  }, [session, streaming]);

  if (!session) {
    return (
      <div className="min-h-full flex items-center justify-center p-4">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setErr(null);
            setBusy(true);
            try {
              const r = await pair({ code, label });
              saveSession(r);
              setSession(r);
            } catch (e) {
              setErr((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
          className="w-full max-w-sm bg-white rounded-lg shadow p-6 space-y-4"
        >
          <div>
            <h1 className="text-xl font-semibold">GetKids</h1>
            <p className="text-sm text-slate-600">Child agent — pair with parent</p>
          </div>
          <input
            inputMode="numeric"
            maxLength={6}
            placeholder="6-digit code"
            className="w-full border rounded px-3 py-3 text-center text-2xl font-mono tracking-widest"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            required
          />
          <input
            placeholder="Device label (e.g. Adi's tablet)"
            className="w-full border rounded px-3 py-2"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            required
          />
          {err && <p className="text-sm text-red-600">{err}</p>}
          <button
            disabled={busy || code.length !== 6}
            className="w-full py-3 rounded bg-slate-800 text-white disabled:opacity-50"
            type="submit"
          >
            {busy ? "Pairing…" : "Pair this device"}
          </button>
          <p className="text-xs text-slate-500 leading-snug">
            By pairing, you agree to be supervised. The supervising parent can
            see this device's location, battery, app usage, and notifications.
            They cannot read your private messages, your camera, or your
            microphone — and you'll always see a banner when they're viewing
            your screen.
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-full flex flex-col">
      {/* persistent disclosure banner — anti-stalkerware indicator */}
      <div className="bg-emerald-700 text-white text-sm px-4 py-2 flex items-center justify-between">
        <span>👁️ Supervised by parent — GetKids is active</span>
        <button
          className="text-xs underline"
          onClick={() => {
            if (confirm("Sign out this device from the family? Your parent will be notified.")) {
              clearSession();
              setSession(null);
            }
          }}
        >
          Sign out
        </button>
      </div>

      {mirrorActive && (
        <div className="bg-red-600 text-white text-sm px-4 py-2 animate-pulse">
          🔴 Parent is viewing your screen right now
        </div>
      )}

      {locked ? (
        <LockScreen lastCommand={lastCommand} />
      ) : (
        <main className="flex-1 p-4 space-y-4">
          <section className="bg-white rounded shadow p-4 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">{session.device.label}</div>
                <div className="text-xs text-slate-500">platform: {isNative ? "android (native)" : "web simulator"}</div>
              </div>
              <div className="text-right text-sm">
                <div>Battery {battery}% {charging ? "⚡" : ""}</div>
                <div className="text-slate-500">App: {currentApp}</div>
              </div>
            </div>
          </section>

          <section className="bg-white rounded shadow p-4 space-y-3">
            <h2 className="font-semibold">Simulator controls</h2>
            <div className="flex flex-wrap gap-2">
              <button
                className={`px-3 py-2 rounded text-sm ${streaming ? "bg-amber-600 text-white" : "bg-slate-800 text-white"}`}
                onClick={() => setStreaming((v) => !v)}
              >
                {streaming ? "Stop streaming events" : "Start streaming events"}
              </button>
              <button
                className="px-3 py-2 rounded text-sm bg-slate-700 text-white"
                onClick={() => sender.current?.event({ kind: "sos", payload: {}, severity: "critical" })}
              >
                🚨 SOS
              </button>
              <button
                className="px-3 py-2 rounded text-sm border"
                onClick={() => setCharging((c) => !c)}
              >
                Toggle charging ({charging ? "on" : "off"})
              </button>
              <button
                className="px-3 py-2 rounded text-sm border"
                onClick={() => setBattery((b) => Math.max(0, b - 5))}
              >
                Drain 5%
              </button>
              <button
                className="px-3 py-2 rounded text-sm border"
                onClick={() => setBattery((b) => Math.min(100, b + 5))}
              >
                Charge 5%
              </button>
            </div>
            <div className="text-xs text-slate-500">
              Last position: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
            </div>
          </section>

          {lastCommand && (
            <section className="bg-slate-100 rounded p-3 text-xs">
              Last parent command: <span className="font-mono">{lastCommand.kind}</span> at{" "}
              {new Date(lastCommand.issuedAt).toLocaleTimeString()}
            </section>
          )}

          <EngagementPanel deviceToken={session.deviceToken} />

          <PrivacyDashboard deviceToken={session.deviceToken} />

          {isNative && <PermissionsPanel />}
        </main>
      )}

      {snapshotFlash && (
        <div className="fixed inset-0 bg-white/90 flex items-center justify-center text-2xl font-semibold z-50">
          📸 Screen snapshot taken by parent
        </div>
      )}
    </div>
  );
}

function LockScreen({ lastCommand }: { lastCommand: Command | null }) {
  return (
    <div className="flex-1 flex items-center justify-center bg-slate-900 text-white p-8">
      <div className="text-center space-y-4">
        <div className="text-6xl">🔒</div>
        <h2 className="text-2xl font-semibold">Device locked by parent</h2>
        <p className="text-slate-300 text-sm">
          {lastCommand?.issuedAt
            ? `Locked at ${new Date(lastCommand.issuedAt).toLocaleTimeString()}`
            : ""}
        </p>
        <p className="text-slate-400 text-xs max-w-sm mx-auto">
          Ask your parent for an unlock or wait for your schedule. In a real
          emergency, press SOS in the system shortcut.
        </p>
      </div>
    </div>
  );
}

function hhmmToMinutes(s: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (!m) return 0;
  return Number(m[1]) * 60 + Number(m[2]);
}

function detectDeviceLabel(): string {
  if (typeof navigator !== "undefined") {
    if (/Android/i.test(navigator.userAgent)) return "Android device";
    if (/iPad|iPhone|iPod/i.test(navigator.userAgent)) return "iOS device";
  }
  return "Web simulator";
}
