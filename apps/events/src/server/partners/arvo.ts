/**
 * ARVO partner adapter. Testing talks only to staging: https://arvo-staging.fly.dev
 * Production hosts arvo.is and arvo.events are refused. Holds and booking requests stay
 * disabled unless ARVO_ALLOW_HOLDS=1, and this site never turns that on by itself.
 *
 * Public MCP on staging, confirmed 21 December 2026: POST /mcp, no key required.
 * GET /api/status is the health check. GET /api/tix/vendor-slug/:slug/events is the
 * public ticket feed for one vendor.
 */

const STAGING_HOST = "arvo-staging.fly.dev";
const BLOCKED_HOSTS = new Set(["arvo.is", "www.arvo.is", "arvo.events", "www.arvo.events"]);

export type ArvoStatus = {
  configured: boolean;
  reason: "missing-env" | "blocked-host" | "ready";
  base: string | null;
};

export type ArvoVendorHit = {
  key: string;
  name: string;
  town: string | null;
  category: string | null;
  /** Positive ISK amount from ARVO, or null. Never guessed. */
  priceFrom: number | null;
  profileUrl: string | null;
};

function baseUrl(env: Record<string, string | undefined> = process.env): string | null {
  const raw = env.ARVO_API_BASE?.trim().replace(/\/+$/, "");
  return raw || null;
}

export function arvoStatus(env: Record<string, string | undefined> = process.env): ArvoStatus {
  const base = baseUrl(env);
  if (!base) return { configured: false, reason: "missing-env", base: null };
  let host: string;
  try {
    host = new URL(base).hostname;
  } catch {
    return { configured: false, reason: "blocked-host", base };
  }
  if (BLOCKED_HOSTS.has(host) || host !== STAGING_HOST) return { configured: false, reason: "blocked-host", base };
  return { configured: true, reason: "ready", base };
}

function positivePrice(value: unknown): number | null {
  if (!value || typeof value !== "object") return null;
  const amount = (value as { amount?: unknown }).amount;
  return typeof amount === "number" && amount > 0 ? amount : null;
}

async function mcpCall(name: string, args: Record<string, unknown>, env: Record<string, string | undefined> = process.env): Promise<unknown> {
  const status = arvoStatus(env);
  if (!status.configured || !status.base) throw new Error(`ARVO adapter is not ready: ${status.reason}`);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  const key = env.ARVO_API_KEY?.trim();
  if (key) headers.Authorization = `Bearer ${key}`;
  const res = await fetch(`${status.base}/mcp`, {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
  });
  if (!res.ok) throw new Error(`ARVO MCP ${name} failed: ${res.status}`);
  const body = (await res.json()) as { result?: { structuredContent?: unknown; content?: { text?: string }[] }; error?: { message?: string } };
  if (body.error) throw new Error(body.error.message ?? `ARVO MCP ${name} error`);
  if (body.result?.structuredContent) return body.result.structuredContent;
  const text = body.result?.content?.[0]?.text;
  return text ? JSON.parse(text) : null;
}

export async function searchArvo(query: { category?: string; area?: string; date?: string; guests?: number; query?: string; limit?: number } = {}, env: Record<string, string | undefined> = process.env): Promise<ArvoVendorHit[]> {
  if (!arvoStatus(env).configured) return [];
  const data = (await mcpCall("search_vendors", { ...query, limit: query.limit ?? 10 }, env)) as { results?: Record<string, unknown>[] } | null;
  return (data?.results ?? []).map((row) => ({
    key: String(row.key ?? ""),
    name: String(row.name ?? ""),
    town: typeof row.town === "string" ? row.town : null,
    category: row.category && typeof row.category === "object" && "key" in row.category ? String((row.category as { key: unknown }).key) : null,
    priceFrom: positivePrice(row.priceFrom),
    profileUrl: typeof row.profileUrl === "string" ? row.profileUrl : null,
  })).filter((row) => row.key && row.name);
}

export async function checkArvoAvailability(key: string, date: string, guests?: number, env: Record<string, string | undefined> = process.env): Promise<unknown> {
  return mcpCall("check_availability", { key, date, ...(guests ? { guests } : {}) }, env);
}

export async function getArvoVendor(key: string, env: Record<string, string | undefined> = process.env): Promise<unknown> {
  return mcpCall("get_vendor", { key }, env);
}

export async function listArvoCategories(env: Record<string, string | undefined> = process.env): Promise<unknown> {
  return mcpCall("list_categories", {}, env);
}

/** Public ticket feed for one vendor slug. Empty when the vendor has no public events. */
export async function listArvoTickets(slug: string, env: Record<string, string | undefined> = process.env): Promise<unknown[]> {
  const status = arvoStatus(env);
  if (!status.configured || !status.base) return [];
  const res = await fetch(`${status.base}/api/tix/vendor-slug/${encodeURIComponent(slug)}/events`, { headers: { Accept: "application/json" } });
  if (!res.ok) return [];
  const data = (await res.json()) as unknown;
  return Array.isArray(data) ? data : [];
}

function holdsAllowed(env: Record<string, string | undefined>): boolean {
  return env.ARVO_ALLOW_HOLDS === "1";
}

/** Holds a table for 15 minutes. Not a booking. Disabled unless ARVO_ALLOW_HOLDS=1. */
export async function holdArvoTable(input: Record<string, unknown>, env: Record<string, string | undefined> = process.env): Promise<unknown> {
  if (!holdsAllowed(env)) throw new Error("ARVO holds are disabled");
  return mcpCall("hold_table", input, env);
}

/** Asks ARVO to email the guest a confirmation link. Disabled unless ARVO_ALLOW_HOLDS=1. */
export async function requestArvoBooking(input: Record<string, unknown>, env: Record<string, string | undefined> = process.env): Promise<unknown> {
  if (!holdsAllowed(env)) throw new Error("ARVO booking requests are disabled");
  return mcpCall("request_booking", input, env);
}
