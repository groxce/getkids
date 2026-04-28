import { useEffect, useRef, useState } from "react";
import { API_URL } from "../api";

interface ChatMsg {
  id: string;
  senderKind: "parent" | "child";
  text: string;
  createdAt: string;
}

interface TimeReq {
  id: string;
  minutes: number;
  reason: string | null;
  status: string;
  createdAt: string;
}

export function EngagementPanel({ deviceToken }: { deviceToken: string }) {
  const [reason, setReason] = useState("");
  const [pickedMinutes, setPickedMinutes] = useState<5 | 15 | 30>(15);
  const [requests, setRequests] = useState<TimeReq[]>([]);
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [pomodoro, setPomodoro] = useState<{ secsLeft: number; running: boolean }>({
    secsLeft: 25 * 60,
    running: false,
  });
  const chatEnd = useRef<HTMLDivElement | null>(null);

  async function refresh() {
    try {
      const [rq, ch] = await Promise.all([
        fetch(`${API_URL}/api/agent/time-requests`, {
          headers: { authorization: `Bearer ${deviceToken}` },
        }).then((r) => r.json() as Promise<{ requests: TimeReq[] }>),
        fetch(`${API_URL}/api/agent/chat`, {
          headers: { authorization: `Bearer ${deviceToken}` },
        }).then((r) => r.json() as Promise<{ messages: ChatMsg[] }>),
      ]);
      setRequests(rq.requests ?? []);
      setChat(ch.messages ?? []);
      setTimeout(() => chatEnd.current?.scrollIntoView({ behavior: "smooth" }), 50);
    } catch {
      /* ignore — server may be offline */
    }
  }

  useEffect(() => {
    void refresh();
    const t = window.setInterval(refresh, 5000);
    return () => window.clearInterval(t);
     
  }, [deviceToken]);

  useEffect(() => {
    if (!pomodoro.running) return;
    const t = window.setInterval(() => {
      setPomodoro((p) => {
        if (!p.running) return p;
        if (p.secsLeft <= 0) return { secsLeft: 0, running: false };
        return { ...p, secsLeft: p.secsLeft - 1 };
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [pomodoro.running]);

  async function requestTime() {
    setBusy(true);
    try {
      await fetch(`${API_URL}/api/agent/time-requests`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${deviceToken}`,
        },
        body: JSON.stringify({ minutes: pickedMinutes, reason: reason || undefined }),
      });
      setReason("");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function sendMsg() {
    const text = draft.trim();
    if (!text) return;
    setBusy(true);
    try {
      await fetch(`${API_URL}/api/agent/chat`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${deviceToken}`,
        },
        body: JSON.stringify({ text }),
      });
      setDraft("");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const mm = String(Math.floor(pomodoro.secsLeft / 60)).padStart(2, "0");
  const ss = String(pomodoro.secsLeft % 60).padStart(2, "0");

  return (
    <section className="bg-white rounded shadow p-4 space-y-4">
      <div>
        <h2 className="font-semibold mb-2">Ask for more time</h2>
        <div className="flex gap-1 mb-2">
          {([5, 15, 30] as const).map((m) => (
            <button
              key={m}
              onClick={() => setPickedMinutes(m)}
              className={`px-3 py-2 rounded text-sm ${pickedMinutes === m ? "bg-slate-800 text-white" : "bg-slate-100"}`}
            >
              +{m} min
            </button>
          ))}
        </div>
        <input
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Why? (optional)"
          className="w-full border rounded px-3 py-2 text-sm mb-2"
        />
        <button
          onClick={() => void requestTime()}
          disabled={busy}
          className="px-3 py-2 bg-emerald-700 text-white rounded text-sm"
        >
          Send to parent
        </button>
        {requests.length > 0 && (
          <ul className="text-xs mt-3 divide-y">
            {requests.slice(0, 5).map((r) => (
              <li key={r.id} className="py-1 flex justify-between">
                <span>+{r.minutes} min</span>
                <span
                  className={`px-2 rounded ${
                    r.status === "pending"
                      ? "bg-amber-100 text-amber-700"
                      : r.status === "approved"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-rose-100 text-rose-700"
                  }`}
                >
                  {r.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h2 className="font-semibold mb-2">Pomodoro timer</h2>
        <div className="flex items-center gap-3">
          <div className="text-3xl font-mono">
            {mm}:{ss}
          </div>
          <button
            onClick={() => setPomodoro((p) => ({ ...p, running: !p.running }))}
            className="px-3 py-2 rounded bg-slate-800 text-white text-sm"
          >
            {pomodoro.running ? "Pause" : "Start"}
          </button>
          <button
            onClick={() => setPomodoro({ secsLeft: 25 * 60, running: false })}
            className="px-3 py-2 rounded border text-sm"
          >
            Reset 25 min
          </button>
          <button
            onClick={() => setPomodoro({ secsLeft: 5 * 60, running: false })}
            className="px-3 py-2 rounded border text-sm"
          >
            Short break (5 min)
          </button>
        </div>
      </div>

      <div>
        <h2 className="font-semibold mb-2">Chat with parent</h2>
        <div className="border rounded p-2 h-40 overflow-auto bg-slate-50 space-y-1 text-sm">
          {chat.length === 0 && (
            <p className="text-xs text-slate-500">No messages yet.</p>
          )}
          {chat.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.senderKind === "child" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[75%] px-2 py-1 rounded ${
                  m.senderKind === "child"
                    ? "bg-slate-800 text-white"
                    : "bg-white border"
                }`}
              >
                <div className="text-xs">{m.text}</div>
                <div
                  className={`text-[10px] mt-0.5 ${
                    m.senderKind === "child" ? "text-slate-300" : "text-slate-500"
                  }`}
                >
                  {new Date(m.createdAt).toLocaleTimeString()}
                </div>
              </div>
            </div>
          ))}
          <div ref={chatEnd} />
        </div>
        <div className="flex gap-2 mt-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void sendMsg()}
            placeholder="Type a message…"
            className="flex-1 border rounded px-3 py-2 text-sm"
          />
          <button
            onClick={() => void sendMsg()}
            disabled={busy || !draft.trim()}
            className="px-3 py-2 bg-slate-800 text-white rounded text-sm disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </div>
    </section>
  );
}
