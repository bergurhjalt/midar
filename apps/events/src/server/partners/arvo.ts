/**
 * ARVO partner adapter. The base URL and key come from env only.
 * When ARVO_API_BASE is unset, preview and development use the staging default.
 * Production never falls back to staging. With no ARVO_API_BASE, ARVO is off.
 * A failed, slow or invalid response returns no ARVO data.
 * Holds and booking requests are never called.
 */

/** Staging default used only when ARVO_API_BASE is unset and VERCEL_ENV is not production. */
const STAGING_DEFAULT = "https://arvo-staging.fly.dev";
const TIMEOUT_MS = 4000;

export type ArvoStatus = {
  configured: boolean;
  reason: "missing-env" | "invalid-base" | "blocked-staging" | "ready";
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

function production(env: Record<string, string | undefined>): boolean {
  return env.VERCEL_ENV === "production";
}

function stagingUrl(value: string): boolean {
  const lower = value.toLowerCase();
  return lower.includes("staging") || lower.includes("fly.dev");
}

function baseUrl(env: Record<string, string | undefined>): string | null {
  const raw = env.ARVO_API_BASE?.trim().replace(/\/+$/, "");
  if (raw) return raw;
  if (production(env)) return null;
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
  if (production(env) && stagingUrl(base)) return { configured: false, reason: "blocked-staging", base };
  if (production(env) && !env.ARVO_API_KEY?.trim()) return { configured: false, reason: "missing-env", base };
  return { configured: true, reason: "ready", base };
}

/** ARVO-backed sections show only when the concierge flag is on and the adapter is configured. */
export function arvoConciergeEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.ARVO_CONCIERGE === "1" && arvoStatus(env).configured;
}

/** Explicit test markers only. A bare "test" is not a marker, so a real name is kept. */
export function hasTestMarker(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const text = value.toLowerCase();
  return text.includes("grok test") || text.includes("grok-test") || text.includes("[test]") || text.includes("staging");
}

function marked(value: unknown): boolean {
  if (hasTestMarker(value)) return true;
  if (Array.isArray(value)) return value.some(marked);
  if (value && typeof value === "object") return Object.values(value).some(marked);
  return false;
}

function positivePrice(value: unknown): number | null {
  if (!value || typeof value !== "object") return null;
  const amount = (value as { amount?: unknown }).amount;
  return typeof amount === "number" && amount > 0 ? amount : null;
}

async function mcpCall(name: string, args: Record<string, unknown>, env: Record<string, string | undefined>): Promise<unknown> {
  const status = arvoStatus(env);
  if (!status.configured || !status.base) return null;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  const key = env.ARVO_API_KEY?.trim();
  if (key) headers.Authorization = `Bearer ${key}`;
  try {
    const res = await fetch(`${status.base}/mcp`, {
      method: "POST",
      headers,
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { result?: { structuredContent?: unknown; content?: { text?: string }[] }; error?: { message?: string } };
    if (!body || typeof body !== "object" || body.error) return null;
    if (body.result?.structuredContent) return body.result.structuredContent;
    const text = body.result?.content?.[0]?.text;
    if (!text) return null;
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function vendorHit(row: unknown, env: Record<string, string | undefined>): ArvoVendorHit | null {
  if (!row || typeof row !== "object") return null;
  const item = row as Record<string, unknown>;
  const key = typeof item.key === "string" ? item.key.trim() : "";
  const name = typeof item.name === "string" ? item.name.trim() : "";
  if (!key || !name) return null;
  if (production(env) && marked(item)) return null;
  const profileUrl = typeof item.profileUrl === "string" ? item.profileUrl : null;
  if (production(env) && profileUrl && stagingUrl(profileUrl)) return null;
  return {
    key,
    name,
    town: typeof item.town === "string" ? item.town : null,
    category: item.category && typeof item.category === "object" && "key" in item.category ? String((item.category as { key: unknown }).key) : null,
    priceFrom: positivePrice(item.priceFrom),
    profileUrl,
  };
}

export async function searchArvo(query: { category?: string; area?: string; date?: string; guests?: number; query?: string; limit?: number } = {}, env: Record<string, string | undefined> = process.env): Promise<ArvoVendorHit[]> {
  if (!arvoStatus(env).configured) return [];
  try {
    const data = await mcpCall("search_vendors", { ...query, limit: query.limit ?? 10 }, env);
    if (!data || typeof data !== "object" || !Array.isArray((data as { results?: unknown }).results)) return [];
    return (data as { results: unknown[] }).results.map((row) => vendorHit(row, env)).filter((row): row is ArvoVendorHit => row !== null);
  } catch {
    return [];
  }
}

export async function checkArvoAvailability(key: string, date: string, guests?: number, env: Record<string, string | undefined> = process.env): Promise<unknown> {
  if (!arvoStatus(env).configured) return null;
  try {
    return await mcpCall("check_availability", { key, date, ...(guests ? { guests } : {}) }, env);
  } catch {
    return null;
  }
}

export async function getArvoVendor(key: string, env: Record<string, string | undefined> = process.env): Promise<unknown> {
  if (!arvoStatus(env).configured) return null;
  try {
    const data = await mcpCall("get_vendor", { key }, env);
    if (production(env) && marked(data)) return null;
    return data;
  } catch {
    return null;
  }
}

export async function listArvoCategories(env: Record<string, string | undefined> = process.env): Promise<unknown> {
  if (!arvoStatus(env).configured) return null;
  try {
    return await mcpCall("list_categories", {}, env);
  } catch {
    return null;
  }
}

/** Public ticket feed for one vendor slug. Empty when the call fails or the vendor has no public events. */
export async function listArvoTickets(slug: string, env: Record<string, string | undefined> = process.env): Promise<unknown[]> {
  const status = arvoStatus(env);
  if (!status.configured || !status.base) return [];
  try {
    const res = await fetch(`${status.base}/api/tix/vendor-slug/${encodeURIComponent(slug)}/events`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data)) return [];
    if (!production(env)) return data;
    return data.filter((item) => !marked(item) && !(item && typeof item === "object" && typeof (item as { url?: unknown }).url === "string" && stagingUrl((item as { url: string }).url)));
  } catch {
    return [];
  }
}

/** Holds are never called from this site. */
export async function holdArvoTable(_input: Record<string, unknown>, _env: Record<string, string | undefined> = process.env): Promise<unknown> {
  throw new Error("ARVO holds are disabled");
}

/** Booking requests are never called from this site. */
export async function requestArvoBooking(_input: Record<string, unknown>, _env: Record<string, string | undefined> = process.env): Promise<unknown> {
  throw new Error("ARVO booking requests are disabled");
}
