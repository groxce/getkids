import type { PairingCompleteResult, Policy } from "@getkids/shared";

export const API_URL = (import.meta.env.VITE_API_URL as string) ?? "http://localhost:4000";

const KEY = "getkids.child.session";

interface Session {
  deviceToken: string;
  device: PairingCompleteResult["device"];
}

export function loadSession(): Session | null {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
}

export function saveSession(s: Session): void {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function clearSession(): void {
  localStorage.removeItem(KEY);
}

export async function fetchPolicy(deviceToken: string): Promise<Policy> {
  const res = await fetch(`${API_URL}/api/agent/policy`, {
    headers: { authorization: `Bearer ${deviceToken}` },
  });
  if (!res.ok) {
    throw new Error(`policy fetch failed: HTTP ${res.status}`);
  }
  const json = (await res.json()) as { policy: Policy };
  return json.policy;
}

export async function pair(input: { code: string; label: string }): Promise<PairingCompleteResult> {
  const res = await fetch(`${API_URL}/api/pairing/complete`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...input, platform: "web" }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `HTTP ${res.status}`);
  }
  return (await res.json()) as PairingCompleteResult;
}
