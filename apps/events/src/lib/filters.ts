import { z } from "zod";
import { parseDay, type WhenKey } from "./time";
import { AGE_KEYS, HAPPENING_KINDS, KIND_KEYS, ONGOING_KINDS, PRICE_BANDS, SORT_KEYS, WHEN_KEYS, type EventFilters, type EventKindKey, type PageView, type SortKey } from "./filter-params";

export * from "./filter-params";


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

export const slugParam = slug;
