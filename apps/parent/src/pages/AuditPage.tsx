import { useEffect, useState } from "react";
import { api, type AuditEntry } from "../api";
import { useStore } from "../store";

export function AuditPage() {
  const token = useStore((s) => s.accessToken)!;
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load(reset = false) {
    setBusy(true);
    try {
      const r = await api.listAudit(token, {
        limit: 50,
        cursor: reset ? undefined : cursor ?? undefined,
      });
      setEntries(reset ? r.entries : [...entries, ...r.entries]);
      setCursor(r.nextCursor);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void load(true);
     
  }, [token]);

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-4">
      <h1 className="text-2xl font-semibold">Audit log</h1>
      <p className="text-sm text-slate-600">
        Every parent-side action that changes the family — policy edits, geofence updates,
        device commands, child management — is recorded here for transparency.
      </p>

      <div className="bg-white border rounded divide-y">
        {entries.length === 0 ? (
          <p className="p-3 text-sm text-slate-500">No audit entries yet.</p>
        ) : (
          entries.map((e) => (
            <div key={e.id} className="p-3 text-sm flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <div className="font-mono text-xs text-slate-700">{e.action}</div>
                <div className="text-xs text-slate-500 truncate">
                  {e.targetKind}:{e.targetId}
                </div>
              </div>
              <div className="text-xs text-slate-500 whitespace-nowrap">
                {e.parent.email}
              </div>
              <div className="text-xs text-slate-400 whitespace-nowrap">
                {new Date(e.createdAt).toLocaleString()}
              </div>
            </div>
          ))
        )}
      </div>

      {cursor && (
        <button
          onClick={() => void load(false)}
          disabled={busy}
          className="px-3 py-2 border rounded text-sm"
        >
          {busy ? "Loading…" : "Load more"}
        </button>
      )}
    </div>
  );
}
