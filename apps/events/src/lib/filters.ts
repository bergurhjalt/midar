import { z } from "zod";
import { parseDay, rangeFor, type Range, type WhenKey } from "./time";

/** One filter shape for pages and the API; each side maps its own param names onto it. */
export type EventFilters = {
  q?: string;
  category?: string;
  venue?: string;
  city?: string;
  when?: WhenKey;
  from?: string;
  to?: string;
  free?: boolean;
  kids?: boolean;
  newOnSale?: boolean;
  sort: SortKey;
  page: number;
  limit: number;
};

export const SORT_KEYS = ["dags", "vinsaelt", "verd", "nytt", "mikilvaegt"] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export const WHEN_KEYS = ["ikvold", "amorgun", "helgin", "vikan", "manudur"] as const;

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
  hvenaer: optional(z.enum(WHEN_KEYS)),
  fra: optional(day),
  til: optional(day),
  okeypis: optional(flag),
  born: optional(flag),
  nytt: optional(flag),
  rodun: optional(z.enum(SORT_KEYS)),
  sida: optional(z.coerce.number().int().min(1).max(100)),
  syn: optional(z.enum(["listi", "kort"])),
});

export type PageView = "listi" | "kort";

function firstValue(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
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
      when: p.hvenaer,
      from: p.fra,
      to: p.til,
      free: p.okeypis,
      kids: p.born,
      newOnSale: p.nytt,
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
  if (f.when) s.set("hvenaer", f.when);
  if (f.from) s.set("fra", f.from);
  if (f.to) s.set("til", f.to);
  if (f.free) s.set("okeypis", "1");
  if (f.kids) s.set("born", "1");
  if (f.newOnSale) s.set("nytt", "1");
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
    when: z.enum(["tonight", "tomorrow", "weekend", "week", "month"]).optional(),
    from: day.optional(),
    to: day.optional(),
    free: flag.optional(),
    kids: flag.optional(),
    newOnSale: flag.optional(),
    sort: z.enum(["date", "popular", "price", "new", "importance"]).default("date"),
    page: z.coerce.number().int().min(1).max(100).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(24),
  })
  .strict();

const API_WHEN: Record<string, WhenKey> = { tonight: "ikvold", tomorrow: "amorgun", weekend: "helgin", week: "vikan", month: "manudur" };
const API_SORT: Record<string, SortKey> = { date: "dags", popular: "vinsaelt", price: "verd", new: "nytt", importance: "mikilvaegt" };

export function apiToFilters(q: z.infer<typeof apiEventQuery>): EventFilters {
  return {
    q: q.q || undefined,
    category: q.category,
    venue: q.venue,
    city: q.city,
    when: q.when ? API_WHEN[q.when] : undefined,
    from: q.from,
    to: q.to,
    free: q.free,
    kids: q.kids,
    newOnSale: q.newOnSale,
    sort: API_SORT[q.sort]!,
    page: q.page,
    limit: q.limit,
  };
}

/** Resolve the time window: explicit dates win over a named window; default is from now on. */
export function resolveRange(f: EventFilters, now = new Date()): Range {
  if (f.from || f.to) {
    const from = f.from ? parseDay(f.from) : now;
    const to = f.to ? new Date(parseDay(f.to).getTime() + 86_400_000) : undefined;
    return { from: from < now ? now : from, to };
  }
  if (f.when) return rangeFor(f.when, now);
  return { from: now };
}

export const slugParam = slug;
