/**
 * Filter shape, keys and URL building without zod, so client components (the filter sheet) do not
 * ship the validator. Parsing with zod stays in ./filters, which re-exports everything here.
 */
import { parseDay, rangeFor, rangeForDay, type Range, type WhenKey } from "./time";

/** One filter shape for pages and the API; each side maps its own param names onto it. */
export type EventFilters = {
  q?: string;
  category?: string;
  venue?: string;
  city?: string;
  /** Icelandic postal code, three digits. "101" is central Reykjavík. */
  postal?: string;
  /** Region slug (packages/ingest/src/regions.ts). */
  region?: string;
  when?: WhenKey;
  /** One calendar day, YYYY-MM-DD; the date strip's primary control. */
  day?: string;
  from?: string;
  to?: string;
  free?: boolean;
  kids?: boolean;
  newOnSale?: boolean;
  /** Price band. */
  price?: PriceBand;
  /** Age: "allir" (no limit stated or under 18), "18" (18 and over). */
  age?: AgeKey;
  /** Wheelchair access stated. */
  accessible?: boolean;
  /** Which kinds to list. Default: everything but exhibitions and programmes ("Að gerast"). */
  kinds?: EventKindKey[];
  /** Sport and competition, for /ithrottir. */
  sport?: string;
  competition?: string;
  sort: SortKey;
  page: number;
  limit: number;
};

export const SORT_KEYS = ["dags", "vinsaelt", "verd", "nytt", "mikilvaegt"] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export const WHEN_KEYS = ["idag", "ikvold", "amorgun", "helgin", "vikan", "manudur"] as const;
export const PRICE_BANDS = ["okeypis", "undir-3000", "3000-8000", "yfir-8000"] as const;
export type PriceBand = (typeof PRICE_BANDS)[number];
export const AGE_KEYS = ["allir", "18"] as const;
export type AgeKey = (typeof AGE_KEYS)[number];
export const KIND_KEYS = ["event", "film", "match", "exhibition", "programme"] as const;
export type EventKindKey = (typeof KIND_KEYS)[number];
/** What a day listing holds by default: things that happen at a time, not things that are open. */
export const HAPPENING_KINDS: EventKindKey[] = ["event", "film", "match"];
export const ONGOING_KINDS: EventKindKey[] = ["exhibition", "programme"];

export type PageView = "listi" | "kort";

/** Back to page params, for links that change one filter. */
export function toPageParams(f: Partial<EventFilters> & { view?: PageView }): URLSearchParams {
  const s = new URLSearchParams();
  if (f.q) s.set("q", f.q);
  if (f.category) s.set("flokkur", f.category);
  if (f.venue) s.set("stadur", f.venue);
  if (f.city) s.set("baer", f.city);
  if (f.postal) s.set("postnr", f.postal);
  if (f.region) s.set("svaedi", f.region);
  if (f.when) s.set("hvenaer", f.when);
  if (f.day) s.set("dagur", f.day);
  if (f.from) s.set("fra", f.from);
  if (f.to) s.set("til", f.to);
  if (f.price) s.set("verd", f.price);
  else if (f.free) s.set("okeypis", "1");
  if (f.kids) s.set("born", "1");
  if (f.newOnSale) s.set("nytt", "1");
  if (f.age) s.set("aldur", f.age);
  if (f.accessible) s.set("adgengi", "1");
  if (f.kinds && f.kinds.length) {
    const all = [...HAPPENING_KINDS, ...ONGOING_KINDS];
    if (all.every((k) => f.kinds!.includes(k))) s.set("igangi", "1");
    else if (!HAPPENING_KINDS.every((k) => f.kinds!.includes(k)) || f.kinds.length !== HAPPENING_KINDS.length) s.set("tegund", f.kinds.join(","));
  }
  if (f.sport) s.set("grein", f.sport);
  if (f.competition) s.set("mot", f.competition);
  if (f.sort && f.sort !== "dags") s.set("rodun", f.sort);
  if (f.page && f.page > 1) s.set("sida", String(f.page));
  if (f.view && f.view !== "listi") s.set("syn", f.view);
  return s;
}


/** Resolve the time window: a day wins, then explicit dates, then a named window; default is from now on. */
export function resolveRange(f: EventFilters, now = new Date()): Range {
  if (f.day) return rangeForDay(f.day, now);
  if (f.from || f.to) {
    const from = f.from ? parseDay(f.from) : now;
    const to = f.to ? new Date(parseDay(f.to).getTime() + 86_400_000) : undefined;
    return { from: from < now ? now : from, to };
  }
  if (f.when) return rangeFor(f.when, now);
  return { from: now };
}

/** Price band → [min, max] in ISK; null max means open-ended. */
export function priceBounds(band: PriceBand): { min: number; max: number | null } {
  switch (band) {
    case "okeypis":
      return { min: 0, max: 0 };
    case "undir-3000":
      return { min: 0, max: 2999 };
    case "3000-8000":
      return { min: 3000, max: 8000 };
    case "yfir-8000":
      return { min: 8001, max: null };
  }
}

/** True when any filter beyond time and sort is set (for "hreinsa síur"). */
export function hasActiveFilters(f: EventFilters): boolean {
  return Boolean(f.q || f.category || f.venue || f.city || f.postal || f.region || f.free || f.kids || f.newOnSale || f.price || f.age || f.accessible || f.sport || f.competition);
}
