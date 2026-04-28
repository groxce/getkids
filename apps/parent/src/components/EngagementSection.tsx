import { useEffect, useRef, useState } from "react";
import { api, type BadgeItem, type ChatItem, type TimeRequestItem } from "../api";
import { useStore } from "../store";

const BADGE_LABELS: Record<string, { label: string; emoji: string; description: string }> = {
  bedtime_streak_7: { label: "Bedtime streak", emoji: "🌙", description: "7 nights honoring bedtime." },
  study_focus_5: { label: "Focus champ", emoji: "🎯", description: "5 study sessions completed." },
  green_day: { label: "Green day", emoji: "🌳", description: "A full day under daily quota." },
};

export function EngagementSection({
  childId,
  childName,
}: {
  childId: string;
  childName: string;
}) {
  const token = useStore((s) => s.accessToken)!;
  const [requests, setRequests] = useState<TimeRequestItem[]>([]);
  const [badges, setBadges] = useState<BadgeItem[]>([]);
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const chatEnd = useRef<HTMLDivElement | null>(null);

  async function refresh() {
    const [r, b, c] = await Promise.all([
      api.listTimeRequests(token, "pending"),
      api.listBadges(token, childId),
      api.listChat(token, childId),
    ]);
    setRequests(r.requests.filter((x) => x.childId === childId));
    setBadges(b.badges);
    setMessages(c.messages);
    setTimeout(() => chatEnd.current?.scrollIntoView({ behavior: "smooth" }), 50);
  }

  useEffect(() => {
    void refresh();
    const t = window.setInterval(refresh, 5000);
    return () => window.clearInterval(t);
     
  }, [childId, token]);

  async function decide(id: string, approve: boolean) {
    setBusy(true);
    try {
      await api.decideTimeRequest(token, id, approve);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    const text = draft.trim();
    if (!text) return;
    setBusy(true);
    try {
      await api.sendChat(token, text, childId);
      setDraft("");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bg-white border rounded p-4 space-y-4">
      <h2 className="text-lg font-semibold">Engagement</h2>

      <div>
        <h3 className="text-sm font-medium mb-1">Pending time requests</h3>
        {requests.length === 0 ? (
          <p className="text-xs text-slate-500">No pending requests.</p>
        ) : (
          <ul className="text-sm divide-y">
            {requests.map((r) => (
              <li key={r.id} className="py-2 flex items-center justify-between gap-2">
                <div>
                  <span className="font-medium">+{r.minutes} min</span>
                  <span className="text-xs text-slate-500 ml-2">
                    {new Date(r.createdAt).toLocaleTimeString()}
                  </span>
                  {r.reason && <p className="text-xs text-slate-600 italic">"{r.reason}"</p>}
                </div>
                <div className="flex gap-1">
                  <button
                    disabled={busy}
                    onClick={() => decide(r.id, true)}
                    className="px-2 py-1 rounded bg-emerald-600 text-white text-xs"
                  >
                    Approve
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => decide(r.id, false)}
                    className="px-2 py-1 rounded bg-rose-600 text-white text-xs"
                  >
                    Deny
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="text-sm font-medium mb-1">Badges earned</h3>
        {badges.length === 0 ? (
          <p className="text-xs text-slate-500">No badges yet.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {badges.map((b) => {
              const meta = BADGE_LABELS[b.code] ?? { label: b.code, emoji: "🏅", description: "" };
              return (
                <li
                  key={b.id}
                  title={`${meta.description} — ${new Date(b.awardedAt).toLocaleDateString()}`}
                  className="flex items-center gap-1 px-2 py-1 rounded-full bg-amber-100 text-amber-800 text-xs"
                >
                  <span>{meta.emoji}</span>
                  <span>{meta.label}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div>
        <h3 className="text-sm font-medium mb-1">Chat with {childName}</h3>
        <div className="border rounded p-2 h-48 overflow-auto bg-slate-50 space-y-1 text-sm">
          {messages.length === 0 && (
            <p className="text-xs text-slate-500">No messages yet.</p>
          )}
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.senderKind === "parent" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[75%] px-2 py-1 rounded ${
                  m.senderKind === "parent"
                    ? "bg-slate-800 text-white"
                    : "bg-white border"
                }`}
              >
                <div className="text-xs">{m.text}</div>
                <div
                  className={`text-[10px] mt-0.5 ${
                    m.senderKind === "parent" ? "text-slate-300" : "text-slate-500"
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
            onKeyDown={(e) => e.key === "Enter" && void send()}
            placeholder={`Message ${childName}…`}
            className="flex-1 border rounded px-3 py-2 text-sm"
          />
          <button
            onClick={() => void send()}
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
