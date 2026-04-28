import { useEffect, useState } from "react";
import {
  fetchPermissionStatuses,
  requestPermission,
  type PermissionStatus,
} from "./permissions";

export function PermissionsPanel() {
  const [perms, setPerms] = useState<PermissionStatus[]>([]);

  async function refresh() {
    setPerms(await fetchPermissionStatuses());
  }

  useEffect(() => {
    void refresh();
    const id = setInterval(() => void refresh(), 5000);
    return () => clearInterval(id);
  }, []);

  return (
    <section className="bg-white rounded shadow p-4 space-y-3">
      <div>
        <h2 className="font-semibold">Supervision permissions</h2>
        <p className="text-xs text-slate-500">
          Each item explains exactly what GetKids does with the permission.
          Tap "Grant" to open the OS settings page.
        </p>
      </div>
      <ul className="space-y-2">
        {perms.map((p) => (
          <li
            key={p.id}
            className={`border rounded p-3 ${p.granted ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200"}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-medium text-sm">{p.label}</div>
                <div className="text-xs text-slate-600 leading-snug">{p.rationale}</div>
              </div>
              <div className="text-right shrink-0 space-y-1">
                <div className={`text-xs font-mono ${p.granted ? "text-emerald-700" : "text-amber-700"}`}>
                  {p.granted ? "granted" : p.required ? "required" : "optional"}
                </div>
                {!p.granted && (
                  <button
                    type="button"
                    onClick={() => void requestPermission(p.id).then(() => refresh())}
                    className="px-2 py-1 rounded text-xs bg-slate-800 text-white"
                  >
                    Grant
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
