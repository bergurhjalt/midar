import { z } from "zod";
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

const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,80}$/);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => !Number.isNaN(parseDay(s).getTime()), "Ógild dagsetning");
const flag = z
  .enum(["1", "true", "0", "false"])
  .transform((v) => v === "1" || v === "true");
const optional = <T extends z.ZodType>(s: T) => z.preprocess((v) => (v === "" || v === null ? undefined : v), s.optional());

/** Public page params (Icelandic). Invalid values are dropped rather than erroring the page. */
const pageParams = z.object({
  q: optional(z.string().trim().max(100)),
  flokkur: optional(slug),
  stadur: optional(slug),
  baer: optional(z.string().trim().max(60)),
  postnr: optional(z.string().regex(/^\d{3}$/)),
  svaedi: optional(slug),
  hvenaer: optional(z.enum(WHEN_KEYS)),
  dagur: optional(day),
  fra: optional(day),
  til: optional(day),
  okeypis: optional(flag),
  born: optional(flag),
  nytt: optional(flag),
  verd: optional(z.enum(PRICE_BANDS)),
  aldur: optional(z.enum(AGE_KEYS)),
  adgengi: optional(flag),
  igangi: optional(flag),
  tegund: optional(z.string().regex(/^[a-z,]{1,60}$/)),
  grein: optional(slug),
  mot: optional(slug),
  rodun: optional(z.enum(SORT_KEYS)),
  sida: optional(z.coerce.number().int().min(1).max(100)),
  syn: optional(z.enum(["listi", "kort"])),
});

export type PageView = "listi" | "kort";

function firstValue(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

function parseKinds(v: string | undefined): EventKindKey[] | undefined {
  if (!v) return undefined;
  const list = v.split(",").filter((k): k is EventKindKey => (KIND_KEYS as readonly string[]).includes(k));
  return list.length ? list : undefined;
}

export function parsePageParams(raw: Record<string, string | string[] | undefined>): {
  filters: EventFilters;
  view: PageView;
} {
  // Validate field by field so one bad param doesn't throw away the rest.
  const out: Record<string, unknown> = {};
  for (const [key, schema] of Object.entries(pageParams.shape)) {
    const r = schema.safeParse(firstValue(raw[key]));
    if (r.success && r.data !== undefined) out[key] = r.data;
  }
  const p = out as z.infer<typeof pageParams>;
  return {
    view: p.syn ?? "listi",
    filters: {
      q: p.q || undefined,
      category: p.flokkur,
      venue: p.stadur,
      city: p.baer,
      postal: p.postnr,
      region: p.svaedi,
      when: p.hvenaer,
      day: p.dagur,
      from: p.fra,
      to: p.til,
      free: p.okeypis || p.verd === "okeypis" || undefined,
      kids: p.born,
      newOnSale: p.nytt,
      price: p.verd,
      age: p.aldur,
      accessible: p.adgengi,
      kinds: parseKinds(p.tegund) ?? (p.igangi ? [...HAPPENING_KINDS, ...ONGOING_KINDS] : undefined),
      sport: p.grein,
      competition: p.mot,
      sort: p.rodun ?? (p.nytt ? "nytt" : "dags"),
      page: p.sida ?? 1,
      limit: 24,
    },
  };
}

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

/** API query params (English). Invalid values are a 400. */
export const apiEventQuery = z
  .object({
    q: z.string().trim().max(100).optional(),
    category: slug.optional(),
    venue: slug.optional(),
    city: z.string().trim().max(60).optional(),
    postal: z.string().regex(/^\d{3}$/).optional(),
    region: slug.optional(),
    when: z.enum(["today", "tonight", "tomorrow", "weekend", "week", "month"]).optional(),
    day: day.optional(),
    from: day.optional(),
    to: day.optional(),
    free: flag.optional(),
    kids: flag.optional(),
    newOnSale: flag.optional(),
    price: z.enum(PRICE_BANDS).optional(),
    age: z.enum(AGE_KEYS).optional(),
    accessible: flag.optional(),
    kind: z.string().regex(/^[a-z,]{1,60}$/).optional(),
    sport: slug.optional(),
    competition: slug.optional(),
    sort: z.enum(["date", "popular", "price", "new", "importance"]).default("date"),
    page: z.coerce.number().int().min(1).max(100).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(24),
  })
  .strict();

const API_WHEN: Record<string, WhenKey> = { today: "idag", tonight: "ikvold", tomorrow: "amorgun", weekend: "helgin", week: "vikan", month: "manudur" };
const API_SORT: Record<string, SortKey> = { date: "dags", popular: "vinsaelt", price: "verd", new: "nytt", importance: "mikilvaegt" };

export function apiToFilters(q: z.infer<typeof apiEventQuery>): EventFilters {
  return {
    q: q.q || undefined,
    category: q.category,
    venue: q.venue,
    city: q.city,
    postal: q.postal,
    region: q.region,
    when: q.when ? API_WHEN[q.when] : undefined,
    day: q.day,
    from: q.from,
    to: q.to,
    free: q.free || q.price === "okeypis" || undefined,
    kids: q.kids,
    newOnSale: q.newOnSale,
    price: q.price,
    age: q.age,
    accessible: q.accessible,
    kinds: parseKinds(q.kind),
    sport: q.sport,
    competition: q.competition,
    sort: API_SORT[q.sort]!,
    page: q.page,
    limit: q.limit,
  };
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

export const slugParam = slug;
