import { useEffect, useState } from "react";
import type { Policy, WebHit } from "@getkids/shared";
import { api } from "../api";

const CATEGORY_ORDER: Array<{ id: string; label: string; description: string }> = [
  { id: "adult", label: "Adult content", description: "Pornography, NSFW, sex cams." },
  { id: "gambling", label: "Gambling", description: "Casinos, sportsbooks, lotteries." },
  { id: "social", label: "Social media", description: "Facebook, Instagram, TikTok, X, Discord, Reddit." },
  { id: "gaming", label: "Online gaming", description: "Roblox, Fortnite, Steam, browser-game hubs." },
  { id: "streaming", label: "Streaming", description: "YouTube, Netflix, Twitch, etc." },
  { id: "news", label: "News", description: "Mainstream news outlets — block if you want focus time." },
  { id: "drugs", label: "Drugs", description: "Cannabis, RC vendors, drug-info forums." },
  { id: "weapons", label: "Weapons", description: "Firearm marketplaces and forums." },
  { id: "violence", label: "Graphic violence", description: "Gore, snuff sites." },
];

export function WebFilterSection({
  token,
  childId,
  policy,
  onPolicyUpdated,
}: {
  token: string;
  childId: string;
  policy: Policy;
  onPolicyUpdated: (p: Policy) => void;
}) {
  const [draft, setDraft] = useState<{
    webCategories: Record<string, boolean>;
    blockedUrls: string;
    allowedUrls: string;
    keywords: string;
    safeSearch: boolean;
    youtubeRestricted: boolean;
  }>(() => ({
    webCategories: { ...policy.webCategories },
    blockedUrls: policy.blockedUrls.join("\n"),
    allowedUrls: policy.allowedUrls.join("\n"),
    keywords: policy.keywords.join(", "),
    safeSearch: policy.safeSearch,
    youtubeRestricted: policy.youtubeRestricted,
  }));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [hits, setHits] = useState<WebHit[]>([]);
  const [hitFilter, setHitFilter] = useState<"all" | "block" | "allow">("all");
  const [hitsLoading, setHitsLoading] = useState(false);

  async function refreshHits() {
    setHitsLoading(true);
    try {
      const r = await api.listWebHits(token, childId, {
        limit: 100,
        action: hitFilter === "all" ? undefined : hitFilter,
      });
      setHits(r.webhits);
    } finally {
      setHitsLoading(false);
    }
  }

  useEffect(() => {
    void refreshHits();
     
  }, [childId, hitFilter]);

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.updatePolicy(token, childId, {
        webCategories: draft.webCategories,
        blockedUrls: splitLines(draft.blockedUrls),
        allowedUrls: splitLines(draft.allowedUrls),
        keywords: splitCsv(draft.keywords),
        safeSearch: draft.safeSearch,
        youtubeRestricted: draft.youtubeRestricted,
      });
      onPolicyUpdated(r.policy);
      setMsg(`Saved. ${r.policy.resolvedBlockedDomains.length} domains in effective blocklist.`);
    } catch (e) {
      setMsg(`Save failed: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  function toggleCategory(id: string) {
    setDraft((d) => ({
      ...d,
      webCategories: { ...d.webCategories, [id]: !d.webCategories[id] },
    }));
  }

  return (
    <section className="bg-white border rounded p-4 space-y-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-semibold">Web filter</h2>
        <span className="text-xs text-slate-500">
          Effective blocklist: {policy.resolvedBlockedDomains.length} domains
        </span>
      </div>

      <div>
        <h3 className="text-sm font-medium mb-2">Categories</h3>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {CATEGORY_ORDER.map((c) => {
            const on = !!draft.webCategories[c.id];
            return (
              <li
                key={c.id}
                className={`border rounded p-2 cursor-pointer ${on ? "bg-rose-50 border-rose-200" : "bg-slate-50"}`}
                onClick={() => toggleCategory(c.id)}
              >
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => toggleCategory(c.id)}
                  />
                  <div>
                    <div className="text-sm font-medium">{c.label}</div>
                    <div className="text-xs text-slate-500">{c.description}</div>
                  </div>
                </label>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="text-sm">
          Custom blocklist (one domain per line)
          <textarea
            rows={5}
            value={draft.blockedUrls}
            onChange={(e) => setDraft({ ...draft, blockedUrls: e.target.value })}
            className="mt-1 w-full border rounded px-3 py-2 font-mono text-xs"
            placeholder="example.com&#10;ads.example.com"
          />
        </label>
        <label className="text-sm">
          Custom allowlist (overrides categories)
          <textarea
            rows={5}
            value={draft.allowedUrls}
            onChange={(e) => setDraft({ ...draft, allowedUrls: e.target.value })}
            className="mt-1 w-full border rounded px-3 py-2 font-mono text-xs"
            placeholder="khanacademy.org&#10;wikipedia.org"
          />
        </label>
      </div>

      <label className="text-sm block">
        Keyword watchlist (comma-separated — alerts you when a search query
        contains any of these terms)
        <input
          type="text"
          value={draft.keywords}
          onChange={(e) => setDraft({ ...draft, keywords: e.target.value })}
          className="mt-1 w-full border rounded px-3 py-2"
          placeholder="self-harm, suicide, vape, anorexia"
        />
      </label>

      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={draft.safeSearch}
            onChange={(e) => setDraft({ ...draft, safeSearch: e.target.checked })}
          />
          Force Safe Search on Google / Bing / DuckDuckGo
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={draft.youtubeRestricted}
            onChange={(e) => setDraft({ ...draft, youtubeRestricted: e.target.checked })}
          />
          YouTube Restricted Mode
        </label>
      </div>

      <div className="flex items-center gap-2">
        <button
          disabled={busy}
          onClick={save}
          className="px-3 py-2 bg-slate-800 text-white rounded text-sm disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save web filter"}
        </button>
        {msg && <span className="text-xs text-emerald-700">{msg}</span>}
      </div>

      <div className="border-t pt-3 space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium">Recent web hits</h3>
          <div className="flex gap-1 text-xs">
            {(["all", "block", "allow"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setHitFilter(f)}
                className={`px-2 py-1 rounded ${hitFilter === f ? "bg-slate-800 text-white" : "bg-slate-100"}`}
              >
                {f}
              </button>
            ))}
            <button
              onClick={() => void refreshHits()}
              className="px-2 py-1 rounded bg-slate-100"
              disabled={hitsLoading}
            >
              {hitsLoading ? "…" : "Refresh"}
            </button>
          </div>
        </div>
        {hits.length === 0 ? (
          <p className="text-xs text-slate-500">
            No web hits yet. Hits arrive from the on-device DNS filter; they
            also surface as alerts in real time.
          </p>
        ) : (
          <ul className="text-xs divide-y max-h-60 overflow-auto">
            {hits.map((h) => (
              <li key={h.id} className="py-1 flex items-center justify-between gap-2">
                <span className="font-mono">{h.host}</span>
                <span
                  className={`px-2 py-0.5 rounded ${
                    h.action === "block" ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  {h.action}
                </span>
                <span className="text-slate-500 shrink-0">{h.reason ?? "—"}</span>
                <span className="text-slate-400 shrink-0">
                  {new Date(h.createdAt).toLocaleTimeString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function splitLines(s: string): string[] {
  return s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
}

function splitCsv(s: string): string[] {
  return s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
}
