import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";

export function PasswordResetRequestPage() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.requestPasswordReset(email);
      setDone(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm bg-white border rounded p-6 space-y-3"
      >
        <h1 className="text-xl font-semibold">Reset your password</h1>
        {done ? (
          <p className="text-sm text-emerald-700">
            If that email exists, a reset link was sent. Check your inbox (and the
            backend console — email adapter is a stub in this build).
          </p>
        ) : (
          <>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="parent@example.com"
              className="w-full border rounded px-3 py-2"
            />
            <button
              disabled={busy}
              className="w-full py-2 rounded bg-slate-800 text-white disabled:opacity-50"
            >
              {busy ? "Sending…" : "Send reset link"}
            </button>
          </>
        )}
        <Link to="/login" className="text-xs text-slate-500 underline">
          Back to login
        </Link>
      </form>
    </div>
  );
}

export function PasswordResetConfirmPage() {
  const [search] = useSearchParams();
  const initialToken = search.get("token") ?? "";
  const [token, setToken] = useState(initialToken);
  const [pwd, setPwd] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api.confirmPasswordReset(token, pwd);
      setMsg("Password updated. You can sign in now.");
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm bg-white border rounded p-6 space-y-3"
      >
        <h1 className="text-xl font-semibold">Set new password</h1>
        <input
          type="text"
          required
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="reset token"
          className="w-full border rounded px-3 py-2 font-mono text-sm"
        />
        <input
          type="password"
          required
          minLength={8}
          value={pwd}
          onChange={(e) => setPwd(e.target.value)}
          placeholder="new password (min 8)"
          className="w-full border rounded px-3 py-2"
        />
        <button
          disabled={busy}
          className="w-full py-2 rounded bg-slate-800 text-white disabled:opacity-50"
        >
          {busy ? "Saving…" : "Set password"}
        </button>
        {msg && <p className="text-sm text-slate-700">{msg}</p>}
        <Link to="/login" className="text-xs text-slate-500 underline">
          Back to login
        </Link>
      </form>
    </div>
  );
}
