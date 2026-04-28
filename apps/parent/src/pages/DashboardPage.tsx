import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useStore } from "../store";

export function DashboardPage() {
  const token = useStore((s) => s.accessToken)!;
  const children = useStore((s) => s.children);
  const setChildren = useStore((s) => s.setChildren);
  const alerts = useStore((s) => s.alerts);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [pairing, setPairing] = useState<{ childId: string; code: string; expiresAt: string } | null>(null);

  const refresh = async () => {
    try {
      const r = await api.listChildren(token);
      setChildren(r.children);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
     
  }, [token]);

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Family</h1>
        <button
          onClick={() => setShowAdd(true)}
          className="bg-slate-800 text-white px-3 py-2 rounded text-sm"
        >
          + Add child
        </button>
      </div>

      {loading && <p>Loading…</p>}
      {err && <p className="text-red-600">{err}</p>}

      {!loading && children.length === 0 && (
        <div className="bg-white border rounded p-8 text-center">
          <p className="text-slate-700">No children yet. Add your first child to get started.</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {children.map((c) => (
          <div key={c.id} className="bg-white border rounded p-4 space-y-2">
            <div className="flex items-center justify-between">
              <Link to={`/children/${c.id}`} className="font-medium text-slate-900 hover:underline">
                {c.name}
              </Link>
              <button
                onClick={async () => {
                  const r = await api.startPairing(token, c.id);
                  setPairing({ childId: c.id, code: r.code, expiresAt: r.expiresAt });
                }}
                className="text-xs text-slate-600 border px-2 py-1 rounded hover:bg-slate-100"
              >
                Pair device
              </button>
            </div>
            <div className="text-sm text-slate-600">
              {c.devices.length} device{c.devices.length === 1 ? "" : "s"}
            </div>
            {c.devices.map((d) => (
              <div
                key={d.id}
                className="text-xs flex items-center justify-between border-t pt-2 mt-2"
              >
                <div>
                  <div className="font-medium">{d.label}</div>
                  <div className="text-slate-500">{d.platform}</div>
                </div>
                <div className="text-right">
                  <div>{d.battery !== null ? `${d.battery}% ${d.isCharging ? "⚡" : ""}` : "—"}</div>
                  <div className="text-slate-500">{d.currentApp ?? "idle"}</div>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      {alerts.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Recent alerts</h2>
          <ul className="space-y-1">
            {alerts.slice(0, 5).map((a, i) => (
              <li
                key={i}
                className={`text-sm rounded px-3 py-2 ${
                  a.severity === "critical"
                    ? "bg-red-50 text-red-800 border border-red-200"
                    : a.severity === "warn"
                      ? "bg-amber-50 text-amber-800 border border-amber-200"
                      : "bg-slate-50 text-slate-700 border"
                }`}
              >
                <span className="font-medium">{a.title}</span> · {a.text}
              </li>
            ))}
          </ul>
        </section>
      )}

      {showAdd && (
        <Modal onClose={() => setShowAdd(false)}>
          <h2 className="text-lg font-semibold mb-3">Add a child</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.createChild(token, { name: newName });
              setNewName("");
              setShowAdd(false);
              void refresh();
            }}
            className="space-y-3"
          >
            <input
              className="w-full border rounded px-3 py-2"
              placeholder="Child's name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
            />
            <button className="w-full bg-slate-800 text-white py-2 rounded" type="submit">
              Create
            </button>
          </form>
        </Modal>
      )}

      {pairing && (
        <Modal onClose={() => setPairing(null)}>
          <h2 className="text-lg font-semibold mb-3">Pairing code</h2>
          <p className="text-sm text-slate-600 mb-3">
            Open the child agent on the kid's device, paste this code. It expires in 10 minutes.
          </p>
          <div className="text-4xl font-mono tracking-widest text-center bg-slate-100 py-4 rounded">
            {pairing.code}
          </div>
          <p className="text-xs text-slate-500 mt-3">
            Expires {new Date(pairing.expiresAt).toLocaleTimeString()}
          </p>
        </Modal>
      )}
    </div>
  );
}

function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 bg-black/30 flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded shadow-lg p-6 w-full max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
