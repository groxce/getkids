import { useState } from "react";
import { useStore } from "../store";
import { API_URL } from "../api";

export function PrivacyPage() {
  const accessToken = useStore((s) => s.accessToken)!;
  const logout = useStore((s) => s.logout);
  const [busy, setBusy] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function exportData() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`${API_URL}/api/privacy/export`, {
        headers: { authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `getkids-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setMsg("Export downloaded.");
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function eraseFamily() {
    if (confirmText !== "DELETE_MY_FAMILY") {
      setMsg("Type DELETE_MY_FAMILY to confirm.");
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`${API_URL}/api/privacy/erase`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ confirm: "DELETE_MY_FAMILY" }),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || `HTTP ${res.status}`);
      }
      logout();
      window.location.assign("/login");
    } catch (e) {
      setMsg((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-semibold">Privacy &amp; data</h1>
      <p className="text-sm text-slate-600">
        GetKids gives every family full control over the data we hold. Export everything
        we have, or delete it entirely. Both actions cover every device and child in
        your family.
      </p>

      <section className="border rounded p-4 bg-white space-y-3">
        <h2 className="font-semibold">Download all my data</h2>
        <p className="text-sm text-slate-600">
          A single JSON file with every parent, child, device, event, web hit,
          notification, time request, audit entry, and chat message that belongs to
          your family.
        </p>
        <button
          onClick={exportData}
          disabled={busy}
          className="px-3 py-2 rounded bg-slate-800 text-white text-sm disabled:opacity-50"
        >
          {busy ? "Working…" : "Download family export"}
        </button>
      </section>

      <section className="border border-red-300 rounded p-4 bg-red-50 space-y-3">
        <h2 className="font-semibold text-red-900">Delete my family</h2>
        <p className="text-sm text-red-800">
          This permanently deletes every parent account in this family, every child,
          every paired device, and every byte of activity we recorded. It cannot be
          undone.
        </p>
        <p className="text-sm text-red-800">
          Type{" "}
          <code className="bg-white border border-red-300 px-1 rounded">
            DELETE_MY_FAMILY
          </code>{" "}
          to confirm:
        </p>
        <input
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder="DELETE_MY_FAMILY"
          className="border border-red-300 rounded px-3 py-2 w-full font-mono text-sm"
        />
        <button
          onClick={eraseFamily}
          disabled={busy || confirmText !== "DELETE_MY_FAMILY"}
          className="px-3 py-2 rounded bg-red-700 text-white text-sm disabled:opacity-50"
        >
          {busy ? "Deleting…" : "Permanently delete my family"}
        </button>
      </section>

      <section className="border rounded p-4 bg-white space-y-2">
        <h2 className="font-semibold">Data retention</h2>
        <p className="text-sm text-slate-600">
          We automatically delete older data on a daily schedule:
        </p>
        <ul className="text-sm text-slate-700 list-disc list-inside">
          <li>Foreground events &amp; web hits — 90 days</li>
          <li>Notifications — 60 days</li>
          <li>Audit log — 365 days</li>
          <li>Resolved time requests — 30 days</li>
          <li>Expired pairing codes &amp; password reset tokens — immediately</li>
        </ul>
      </section>

      {msg && <p className="text-sm text-slate-700">{msg}</p>}
    </div>
  );
}
