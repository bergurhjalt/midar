/**
 * ARVO partner adapter. The base URL and key come from env only.
 * When ARVO_API_BASE is unset, development and preview use the staging default.
 * Production stays off until ARVO_API_BASE and ARVO_API_KEY are set.
 * Holds and booking requests are never called.
 */

/** Staging default used only when ARVO_API_BASE is unset outside production. */
const STAGING_DEFAULT = "https://arvo-staging.fly.dev";

export type ArvoStatus = {
  configured: boolean;
  reason: "missing-env" | "invalid-base" | "ready";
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

function baseUrl(env: Record<string, string | undefined>): string | null {
  const raw = env.ARVO_API_BASE?.trim().replace(/\/+$/, "");
  if (raw) return raw;
  if (env.VERCEL_ENV === "production") return null;
  return STAGING_DEFAULT;
}

export function arvoStatus(env: Record<string, string | undefined> = process.env): ArvoStatus {
  const base = baseUrl(env);
  if (!base) return { configured: false, reason: "missing-env", base: null };
  try {
    const url = new URL(base);
    if (url.protocol !== "https:" && url.protocol !== "http:") return { configured: false, reason: "invalid-base", base };
  } catch {
    return { configured: false, reason: "invalid-base", base };
  }
  if (env.VERCEL_ENV === "production" && !env.ARVO_API_KEY?.trim()) {
    return { configured: false, reason: "missing-env", base };
  }
  return { configured: true, reason: "ready", base };
}

/** ARVO-backed sections show only when the concierge flag is on and the adapter is configured. */
export function arvoConciergeEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.ARVO_CONCIERGE === "1" && arvoStatus(env).configured;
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

/** Holds are never called from this site. */
export async function holdArvoTable(_input: Record<string, unknown>, _env: Record<string, string | undefined> = process.env): Promise<unknown> {
  throw new Error("ARVO holds are disabled");
}

/** Booking requests are never called from this site. */
export async function requestArvoBooking(_input: Record<string, unknown>, _env: Record<string, string | undefined> = process.env): Promise<unknown> {
  throw new Error("ARVO booking requests are disabled");
}
