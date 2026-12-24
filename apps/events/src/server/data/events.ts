import "server-only";
import { safeLinkHref } from "@/lib/safe-url";
import {
  categories,
  eventCategories,
  eventOccurrences as o,
  events as e,
  getDb,
  images,
  organizers,
  savedEvents,
  sources,
  venues as v,
  type EventKind,
} from "@midar/db";
import { and, asc, desc, eq, gte, inArray, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { HAPPENING_KINDS, priceBounds, resolveRange, type EventFilters } from "@/lib/filters";
import { committedImage } from "@/lib/image-manifest";
import { pictureFrom, VENUE_ORIGINS, type Picture } from "@/lib/images";
import { committedPhoto } from "@/lib/venue-photos";
import { hideSeedEvents } from "@/lib/seed";
import { tonightBounds } from "@/lib/tonight";
import { addDays, isoDay, startOfDay, startTimeUnconfirmed, type Range } from "@/lib/time";

/** Date-only starts, and 00:00 placeholders whose window runs past the night. */
const unconfirmedStart = sql`(${o.allDay} or ((${o.startsAt} at time zone 'UTC')::time = time '00:00' and (${o.endsAt} is null or ${o.endsAt} >= ${o.startsAt} + interval '4 hours')))`;

export const KIDS_CATEGORY = "fjolskyldan";
const NEW_ON_SALE_DAYS = 7;

export type MatchSummary = {
  sport: string;
  competition: string | null;
  competitionKey: string | null;
  home: { name: string; slug: string | null; crest: Picture | null };
  away: { name: string; slug: string | null; crest: Picture | null };
  homeScore: number | null;
  awayScore: number | null;
  result: string;
  national: boolean;
};

/** One card per event, summarising its occurrences inside the requested window. */
export type EventSummary = {
  id: string;
  slug: string;
  title: string;
  titleEn: string | null;
  kind: EventKind;
  /** The stored picture (never a hotlink); null draws the generated poster. */
  picture: Picture | null;
  /** Licensed venue photo, used when the event itself has no displayable picture. */
  venuePicture?: Picture | null;
  isFree: boolean;
  venueName: string | null;
  /** Cinemas or venues merged onto a grouped card. */
  venueNames?: string[];
  venueSlug: string | null;
  venueCity: string | null;
  lat: number | null;
  lng: number | null;
  nextStart: Date;
  /** nextStart is a date with no clock time (the source gave none). */
  allDay: boolean;
  /** Every start inside the window, ascending (for showtime chips). Capped at 12. */
  starts: Date[];
  /** The starts above that are all-day (epoch ms); see isUntimed() in lib/showings.ts. */
  untimed: number[];
  occurrenceCount: number;
  priceMin: number | null;
  priceMax: number | null;
  allSoldOut: boolean;
  /** Set when every listed occurrence goes on sale in the future. */
  onSaleAt: Date | null;
  /** Latest time tickets opened, for "Nýtt í sölu". */
  latestOnSaleAt: Date | null;
  /** Tickets opened within the last NEW_ON_SALE_DAYS. */
  isNew: boolean;
  /** First category by taxonomy order; picks the ink. */
  categorySlug: string | null;
  /** Every category the event carries, so a rail can leave out a concert that is also tagged theatre. */
  categorySlugs?: string[];
  /** Language cuts merged onto one cinema card. */
  cuts?: ("is" | "en" | "orig")[];
  /** Days in the listed window on which the event plays (day-grouped lists only, counted before the per-day cap). */
  windowDays?: number;
  /** Popularity over the last 7 days from real signals (saves, detail views, ticket clicks). */
  score: number;
  /** Editorial weight for date rails (events.importance). */
  importance: number;
  ageMin: number | null;
  /** Exhibitions and programmes. */
  rangeStart: string | null;
  rangeEnd: string | null;
  recurrence: string | null;
  /** Films. */
  filmId: string | null;
  ageRating: string | null;
  dubbed: boolean;
  /** Matches. */
  match: MatchSummary | null;
};

export type SearchResult = { items: EventSummary[]; hasMore: boolean; page: number; total: number };

/**
 * "Vinsælt": unique devices over the last 7 days, weighted by intent. A save counts 3, a ticket
 * click 4, a detail view 1. No source-provided or seeded popularity.
 */
export const TREND_DAYS = 7;
const scoreSql = sql<number>`(
  3 * (select count(*) from ${savedEvents} where ${savedEvents.eventId} = ${e.id} and ${savedEvents.createdAt} > now() - make_interval(days => ${TREND_DAYS}))
  + (select coalesce(sum(case g.kind when 'ticket_click' then 4 when 'view' then 1 else 0 end), 0) from event_signals g
     where g.event_id = ${e.id} and g.day > current_date - ${TREND_DAYS}::int)
)::int`;
const newOnSaleSql = sql<boolean>`coalesce(max(${o.onSaleAt}) between now() - make_interval(days => ${NEW_ON_SALE_DAYS}) and now(), false)`;

/** Dev seed events drop out of every public list when HIDE_SEED_EVENTS is set. */
const seedFilter = (): SQL | undefined => (hideSeedEvents() ? eq(e.isSeed, false) : undefined);

/** A placeholder venue ("Óþekktur staður") shows its street address instead of a name, and has no page. */
const venueNameSql = sql<string | null>`case when ${v.isPlaceholder} then ${v.address} else ${v.name} end`;
const venueSlugSql = sql<string | null>`case when ${v.isPlaceholder} then null else ${v.slug} end`;
const categorySlugsSql = sql<string[] | null>`(select array_agg(c.slug order by c.sort_order) from event_categories ec join categories c on c.id = ec.category_id where ec.event_id = ${e.id})`;
const primaryCategorySql = sql<string | null>`(select c.slug from event_categories ec join categories c on c.id = ec.category_id
  where ec.event_id = ${e.id} order by c.sort_order limit 1)`;
/** The stored picture as one JSON object (variants, size, dominant colour), or null. */
const pictureSql = sql<Record<string, unknown> | null>`(select jsonb_build_object('variants', i.variants, 'width', i.width, 'height', i.height, 'dominant', i.dominant, 'sourceUrl', i.source_url, 'origin', i.origin, 'credit', i.credit, 'creditUrl', i.credit_url)
  from images i where i.id = ${e.imageId} and i.status = 'ok')`;
const venuePictureSql = sql<Record<string, unknown> | null>`(select jsonb_build_object('variants', i.variants, 'width', i.width, 'height', i.height, 'dominant', i.dominant, 'sourceUrl', i.source_url, 'origin', i.origin, 'credit', i.credit, 'creditUrl', i.credit_url)
  from images i where i.id = ${v.imageId} and i.status = 'ok')`;
const filmSql = sql<{ ageRating: string | null; dubbed: boolean } | null>`(select jsonb_build_object('ageRating', f.age_rating, 'dubbed', f.dubbed) from films f where f.id = ${e.filmId})`;
const matchSql = sql<Record<string, unknown> | null>`(select jsonb_build_object(
    'sport', m.sport, 'competition', m.competition, 'competitionKey', m.competition_key,
    'homeScore', m.home_score, 'awayScore', m.away_score, 'result', m.result, 'national', m.national,
    'home', jsonb_build_object('name', h.name, 'slug', h.slug, 'crest', (select jsonb_build_object('variants', i.variants, 'width', i.width, 'height', i.height, 'dominant', i.dominant) from images i where i.id = h.crest_image_id and i.status = 'ok')),
    'away', jsonb_build_object('name', a.name, 'slug', a.slug, 'crest', (select jsonb_build_object('variants', i.variants, 'width', i.width, 'height', i.height, 'dominant', i.dominant) from images i where i.id = a.crest_image_id and i.status = 'ok')))
  from matches m left join teams h on h.id = m.home_team_id left join teams a on a.id = m.away_team_id where m.event_id = ${e.id})`;

function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

function hasCategory(slug: string): SQL {
  return sql`exists (select 1 from ${eventCategories} join ${categories} on ${categories.id} = ${eventCategories.categoryId}
    where ${eventCategories.eventId} = ${e.id} and ${categories.slug} = ${slug})`;
}

type Raw = {
  id: string;
  slug: string;
  title: string;
  titleEn: string | null;
  kind: EventKind;
  picture: Record<string, unknown> | null;
  venuePicture: Record<string, unknown> | null;
  isFree: boolean;
  venueName: string | null;
  venueSlug: string | null;
  venueCity: string | null;
  lat: number | null;
  lng: number | null;
  nextStart: Date;
  allDay: boolean | null;
  starts: unknown;
  untimed: unknown;
  occurrenceCount: number;
  priceMin: number | null;
  priceMax: number | null;
  allSoldOut: boolean;
  onSaleAt: Date | null;
  latestOnSaleAt: Date | null;
  isNew: boolean;
  categorySlug: string | null;
  categorySlugs?: string[] | null;
  windowDays?: number;
  score: number;
  importance: number;
  ageMin: number | null;
  rangeStart: string | null;
  rangeEnd: string | null;
  recurrence: string | null;
  filmId: string | null;
  film: { ageRating: string | null; dubbed: boolean } | null;
  match: Record<string, unknown> | null;
  imageUrl: string | null;
  pageUrl: string | null;
  sourceUrl: string | null;
  filmKey: string | null;
};

function ownPicture(r: Raw): Picture | null {
  const stored = pictureFrom(r.picture as never);
  // An event row that points at a building photo (an older pass stored the venue picture on the event) has no picture of its own.
  if (stored && VENUE_ORIGINS.has(stored.origin ?? "")) return { ...stored, fromVenue: true };
  return (
    stored ??
    committedImage({
      slug: r.slug,
      title: r.title,
      sourceUrl: r.sourceUrl,
      pageUrl: r.pageUrl,
      imageUrl: r.imageUrl,
      filmKey: r.filmKey,
    })
  );
}

function venueFallback(r: Raw): Picture | null {
  const photo = committedPhoto(r.venueName) ?? pictureFrom(r.venuePicture as never);
  return photo ? { ...photo, fromVenue: true } : null;
}

function shape(r: Raw): EventSummary {
  const m = r.match as (Omit<MatchSummary, "home" | "away"> & { home: { name: string; slug: string | null; crest: Record<string, unknown> | null }; away: { name: string; slug: string | null; crest: Record<string, unknown> | null } }) | null;
  const starts = Array.isArray(r.starts)
    ? [...new Map((r.starts as string[]).map((s) => new Date(s)).filter((d) => !Number.isNaN(d.getTime())).map((d) => [d.toISOString(), d])).values()]
    : [];
  const untimed = Array.isArray(r.untimed) ? (r.untimed as string[]).map((s) => new Date(s).getTime()).filter((n) => !Number.isNaN(n)) : [];
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    titleEn: r.titleEn,
    kind: r.kind,
    picture: ownPicture(r) ?? venueFallback(r),
    venuePicture: venueFallback(r),
    isFree: r.isFree,
    venueName: r.venueName,
    venueSlug: r.venueSlug,
    venueCity: r.venueCity,
    lat: r.lat,
    lng: r.lng,
    nextStart: r.nextStart,
    allDay: r.allDay === true,
    starts,
    untimed,
    occurrenceCount: r.occurrenceCount,
    priceMin: r.priceMin,
    priceMax: r.priceMax,
    allSoldOut: r.allSoldOut,
    onSaleAt: r.onSaleAt,
    latestOnSaleAt: r.latestOnSaleAt,
    isNew: r.isNew,
    categorySlug: r.categorySlug,
    categorySlugs: r.categorySlugs ?? (r.categorySlug ? [r.categorySlug] : []),
    ...(typeof r.windowDays === "number" ? { windowDays: r.windowDays } : {}),
    score: r.score,
    importance: r.importance,
    ageMin: r.ageMin,
    rangeStart: r.rangeStart,
    rangeEnd: r.rangeEnd,
    recurrence: r.recurrence,
    filmId: r.filmId,
    ageRating: r.film?.ageRating ?? null,
    dubbed: r.film?.dubbed ?? false,
    match: m
      ? {
          sport: m.sport,
          competition: m.competition,
          competitionKey: m.competitionKey,
          homeScore: m.homeScore,
          awayScore: m.awayScore,
          result: m.result,
          national: m.national,
          home: { name: m.home?.name ?? "", slug: m.home?.slug ?? null, crest: pictureFrom(m.home?.crest as never) },
          away: { name: m.away?.name ?? "", slug: m.away?.slug ?? null, crest: pictureFrom(m.away?.crest as never) },
        }
      : null,
  };
}

const summaryColumns = () => ({
  id: e.id,
  slug: e.slug,
  title: e.title,
  titleEn: e.titleEn,
  kind: e.kind,
  picture: pictureSql,
  imageUrl: e.imageUrl,
  pageUrl: e.url,
  sourceUrl: sql<string | null>`(select s.url from sources s where s.event_id = ${e.id} and s.url is not null order by s.last_seen_at desc nulls last limit 1)`,
  filmKey: sql<string | null>`(select f.key from films f where f.id = ${e.filmId})`,
  venuePicture: venuePictureSql,
  isFree: e.isFree,
  venueName: venueNameSql,
  venueSlug: venueSlugSql,
  venueCity: v.city,
  categorySlug: primaryCategorySql,
  categorySlugs: categorySlugsSql,
  lat: v.lat,
  lng: v.lng,
  nextStart: sql`min(${o.startsAt})`.mapWith(o.startsAt),
  allDay: sql<boolean | null>`(array_agg(${unconfirmedStart} order by ${o.startsAt}, ${o.allDay}))[1]`,
  starts: sql<string[]>`(array_agg(${o.startsAt}::text order by ${o.startsAt}))[1:12]`,
  untimed: sql<string[] | null>`(array_agg(${o.startsAt}::text order by ${o.startsAt}) filter (where ${unconfirmedStart}))[1:12]`,
  occurrenceCount: sql<number>`count(${o.id})::int`,
  priceMin: sql<number | null>`min(coalesce(${o.priceMin}, ${e.priceMin}))`,
  priceMax: sql<number | null>`max(coalesce(${o.priceMax}, ${e.priceMax}))`,
  allSoldOut: sql<boolean>`bool_and(${o.soldOut})`,
  onSaleAt: sql`case when min(${o.onSaleAt}) > now() then min(${o.onSaleAt}) end`.mapWith(o.onSaleAt),
  latestOnSaleAt: sql`max(${o.onSaleAt})`.mapWith(o.onSaleAt),
  isNew: newOnSaleSql,
  score: scoreSql,
  importance: e.importance,
  ageMin: e.ageMin,
  rangeStart: e.rangeStart,
  rangeEnd: e.rangeEnd,
  recurrence: e.recurrence,
  filmId: e.filmId,
  film: filmSql,
  match: matchSql,
});

/** WHERE for everything but the time window. */
function whereFor(f: EventFilters): (SQL | undefined)[] {
  const where: (SQL | undefined)[] = [ne(e.status, "cancelled"), seedFilter()];
  if (f.q) {
    const pattern = `%${escapeLike(f.q.toLowerCase())}%`;
    where.push(
      sql`unaccent(lower(concat_ws(' ', ${e.title}, ${e.titleEn}, ${e.description}, ${v.name}, ${v.city}))) like unaccent(${pattern})`,
    );
  }
  if (f.category) where.push(hasCategory(f.category));
  if (f.kids) where.push(hasCategory(KIDS_CATEGORY));
  if (f.venue) where.push(eq(v.slug, f.venue));
  if (f.city) where.push(sql`unaccent(lower(${v.city})) = unaccent(lower(${f.city}))`);
  if (f.postal) where.push(sql`${v.postalCode} like ${`${f.postal}%`}`);
  if (f.region) where.push(eq(v.region, f.region));
  if (f.free) where.push(or(eq(e.isFree, true), sql`${o.priceMax} = 0`));
  if (f.age === "18") where.push(sql`${e.ageMin} >= 18`);
  if (f.age === "allir") where.push(sql`coalesce(${e.ageMin}, 0) < 18`);
  if (f.accessible) where.push(or(eq(e.accessible, true), eq(v.accessible, true)));
  const kinds = f.kinds ?? (f.category === "syningar" ? undefined : HAPPENING_KINDS);
  if (kinds) where.push(inArray(e.kind, kinds));
  if (f.sport) where.push(sql`exists (select 1 from matches m where m.event_id = ${e.id} and m.sport = ${f.sport})`);
  if (f.competition) where.push(sql`exists (select 1 from matches m where m.event_id = ${e.id} and m.competition_key = ${f.competition})`);
  return where;
}

/** An occurrence inside the window: timed starts in [from, to), all-day ones in range.allDay when given. */
function windowSql(range: Range): SQL | undefined {
  const timed = and(gte(o.startsAt, range.from), range.to ? lt(o.startsAt, range.to) : undefined);
  if (!range.allDay) return timed;
  return or(and(eq(o.allDay, false), timed), and(eq(o.allDay, true), gte(o.startsAt, range.allDay.from), lt(o.startsAt, range.allDay.to)));
}

/** HAVING for the price band, on the aggregated price. */
function havingFor(f: EventFilters): SQL | undefined {
  const parts: SQL[] = [];
  if (f.newOnSale) parts.push(newOnSaleSql);
  if (f.price && f.price !== "okeypis") {
    const b = priceBounds(f.price);
    const min = sql`min(coalesce(${o.priceMin}, ${e.priceMin}))`;
    parts.push(sql`${min} >= ${b.min}`);
    if (b.max != null) parts.push(sql`${min} <= ${b.max}`);
  }
  return parts.length ? sql.join(parts, sql` and `) : undefined;
}

export async function searchEvents(f: EventFilters, now = new Date(), rangeOverride?: Range, opts?: { stillOn?: boolean; skipCount?: boolean }): Promise<SearchResult> {
  const db = getDb();
  const range = rangeOverride ?? resolveRange(f, now);
  const bounds = opts?.stillOn ? tonightBounds(now) : null;

  const occJoin = and(
    eq(o.eventId, e.id),
    ne(o.status, "cancelled"),
    bounds
      ? and(
          // An all-day listing has no evening, so it is never "still on tonight".
          eq(o.allDay, false),
          gte(o.startsAt, bounds.from),
          lt(o.startsAt, bounds.to),
          or(gte(o.startsAt, bounds.grace), sql`${o.endsAt} is not null and ${o.endsAt} > ${now}`),
        )
      : windowSql(range),
  );
  const where = whereFor(f);
  const having = havingFor(f);

  const nextStart = sql`min(${o.startsAt})`;
  const minPrice = sql<number | null>`min(coalesce(${o.priceMin}, ${e.priceMin}))`;
  const order = {
    // Date stays first. At the same start, a card with a picture and a stated price comes first.
    dags: [asc(nextStart), sql`case when ${e.imageId} is null then 1 else 0 end`, sql`case when coalesce(${minPrice}, 0) <= 0 then 1 else 0 end`, asc(e.title)],
    vinsaelt: [desc(scoreSql), desc(e.importance), asc(nextStart)],
    mikilvaegt: [desc(e.importance), asc(nextStart), asc(e.title)],
    verd: [sql`${minPrice} asc nulls last`, asc(nextStart)],
    nytt: [sql`max(${o.onSaleAt}) desc nulls last`, asc(nextStart)],
  }[f.sort];

  const base = () => db.select(summaryColumns()).from(e).innerJoin(o, occJoin).leftJoin(v, eq(v.id, e.venueId)).where(and(...where)).groupBy(e.id, v.id).having(having);
  const pageQuery = base()
    .orderBy(...order)
    .limit(f.limit + 1)
    .offset((f.page - 1) * f.limit);
  // Rails only need the cards. The count query doubles the home page's database work.
  if (opts?.skipCount) {
    const rows = await pageQuery;
    return { items: rows.slice(0, f.limit).map((r) => shape(r as Raw)), hasMore: rows.length > f.limit, page: f.page, total: rows.length };
  }
  const [rows, totalRow] = await Promise.all([
    pageQuery,
    db.execute<{ n: number }>(sql`select count(*)::int as n from (${base()}) t`),
  ]);
  return { items: rows.slice(0, f.limit).map((r) => shape(r as Raw)), hasMore: rows.length > f.limit, page: f.page, total: Number(totalRow.rows[0]?.n ?? 0) };
}

/** Convenience for rails: first N matching events. */
export async function listEvents(partial: Partial<EventFilters>, limit = 8, range?: Range, now = new Date()): Promise<EventSummary[]> {
  const r = await searchEvents({ sort: "dags", page: 1, ...partial, limit }, now, range, { skipCount: true });
  return r.items;
}

/**
 * SQL twin of listingDay() (lib/time.ts): the day a start is listed under, in Reykjavík time (UTC all
 * year, as listingDay assumes). An all-day listing keeps its own date; every timed start, a real 00:00
 * included, belongs to the evening before until 04:00.
 */
function listingDaySql(): SQL {
  const local = sql`(${o.startsAt} at time zone 'Atlantic/Reykjavik')`;
  return sql`(case when ${o.allDay} then ${local}::date else (${local} - interval '4 hours')::date end)`;
}

/** Í kvöld: starts from now (15 min grace) until 04:00, plus shows whose published end is still ahead. */
export async function listTonight(partial: Partial<EventFilters>, now = new Date(), limit = 8): Promise<EventSummary[]> {
  const r = await searchEvents({ sort: "dags", page: 1, ...partial, when: undefined, day: undefined, limit }, now, undefined, { stillOn: true, skipCount: true });
  return r.items;
}

export type DayGroup = { day: string; items: EventSummary[]; /** Events that day before the per-day cap. */ total: number };

/**
 * The day-grouped listing: for each day in [from, from + days) the events with a showing that day,
 * one card per event per day carrying that day's times, sorted by importance. Exhibitions and
 * programmes are left out unless the filters ask for them (see HAPPENING_KINDS).
 */
export async function listByDay(f: Omit<EventFilters, "sort" | "page" | "limit">, opts: { from?: Date; days?: number; perDay?: number; now?: Date } = {}): Promise<{ groups: DayGroup[]; total: number }> {
  const db = getDb();
  const now = opts.now ?? new Date();
  const from = opts.from ?? startOfDay(now);
  const days = opts.days ?? 7;
  const perDay = opts.perDay ?? 60;
  const to = addDays(startOfDay(from), days);
  const filters: EventFilters = { ...f, sort: "mikilvaegt", page: 1, limit: perDay };
  const where = whereFor(filters);
  const having = havingFor(filters);
  // Night showings until 04:00 belong to the day before; an all-day listing keeps its date. Same as listingDay().
  const dayOf = listingDaySql();
  // Today's all-day listings started at 00:00, before now, and still belong to today.
  const firstDay = startOfDay(from < now ? now : from);
  const rows = await db
    .select({ ...summaryColumns(), day: sql<string>`${dayOf}::text`, windowDays: sql<number>`(count(*) over (partition by ${e.id}))::int` })
    .from(e)
    .innerJoin(
      o,
      and(
        eq(o.eventId, e.id),
        ne(o.status, "cancelled"),
        or(and(eq(o.allDay, false), gte(o.startsAt, from < now ? now : from), lt(o.startsAt, new Date(to.getTime() + 4 * 3_600_000))), and(eq(o.allDay, true), gte(o.startsAt, firstDay), lt(o.startsAt, to))),
      ),
    )
    .leftJoin(v, eq(v.id, e.venueId))
    .where(and(...where))
    .groupBy(e.id, v.id, dayOf)
    .having(having)
    .orderBy(asc(dayOf), desc(e.importance), sql`case when ${e.imageId} is null then 1 else 0 end`, sql`case when min(coalesce(${o.priceMin}, ${e.priceMin})) is null or min(coalesce(${o.priceMin}, ${e.priceMin})) <= 0 then 1 else 0 end`, sql`min(${o.startsAt})`, asc(e.title));
  const groups = new Map<string, EventSummary[]>();
  const totals = new Map<string, number>();
  let total = 0;
  const seen = new Set<string>();
  // The window reads to 04:00 past its end for night showings; those belong to the last day, but a row
  // grouped under the day after the window is outside it and must not count.
  const end = to.toISOString().slice(0, 10);
  for (const r of rows) {
    const day = (r as Raw & { day: string }).day;
    if (day >= end) continue;
    totals.set(day, (totals.get(day) ?? 0) + 1);
    if (!seen.has(r.id)) {
      seen.add(r.id);
      total++;
    }
    const list = groups.get(day) ?? [];
    if (list.length >= perDay) continue;
    list.push(shape(r as Raw));
    groups.set(day, list);
  }
  return { groups: [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, items]) => ({ day, items, total: totals.get(day) ?? items.length })), total };
}

/** "Í gangi núna": exhibitions and programmes open today or soon, most important first. */
export async function listOngoing(partial: Partial<EventFilters> = {}, limit = 12, now = new Date()): Promise<EventSummary[]> {
  const r = await searchEvents({ sort: "mikilvaegt", page: 1, limit: Math.max(limit * 3, limit), when: "vikan", ...partial, kinds: ["exhibition", "programme"] }, now);
  const today = now.toISOString().slice(0, 10);
  return r.items.filter((item) => !item.rangeEnd || item.rangeEnd >= today).slice(0, limit);
}

/** Days (ISO) in the next `days` days that have at least one event matching the filters; the date strip dims the rest. */
export async function daysWithEvents(f: Omit<EventFilters, "sort" | "page" | "limit">, days = 14, now = new Date()): Promise<Set<string>> {
  const db = getDb();
  const from = now;
  const to = addDays(startOfDay(now), days);
  const filters: EventFilters = { ...f, day: undefined, when: undefined, sort: "dags", page: 1, limit: 1 };
  const where = whereFor(filters);
  // The last day's night runs to 04:00 past the window; rows that group under the day after it are left out.
  const rows = await db
    .selectDistinct({ day: sql<string>`${listingDaySql()}::text` })
    .from(e)
    .innerJoin(
      o,
      and(
        eq(o.eventId, e.id),
        ne(o.status, "cancelled"),
        or(and(eq(o.allDay, false), gte(o.startsAt, from), lt(o.startsAt, new Date(to.getTime() + 4 * 3_600_000))), and(eq(o.allDay, true), gte(o.startsAt, startOfDay(now)), lt(o.startsAt, to))),
      ),
    )
    .leftJoin(v, eq(v.id, e.venueId))
    .where(and(...where));
  const end = isoDay(to);
  return new Set(rows.map((r) => r.day).filter((day) => day < end));
}

export type Occurrence = {
  id: string;
  startsAt: Date;
  endsAt: Date | null;
  /** A date with no clock time. */
  allDay: boolean;
  status: "scheduled" | "cancelled" | "postponed" | "sold_out";
  priceMin: number | null;
  priceMax: number | null;
  ticketUrl: string | null;
  soldOut: boolean;
  onSaleAt: Date | null;
  venueName: string | null;
  venueSlug: string | null;
};

export async function getEventBySlug(slug: string, now = new Date()) {
  const db = getDb();
  const [row] = await db
    .select({ event: e, venue: v, organizer: organizers, picture: images })
    .from(e)
    .leftJoin(v, eq(v.id, e.venueId))
    .leftJoin(organizers, eq(organizers.id, e.organizerId))
    .leftJoin(images, and(eq(images.id, e.imageId), eq(images.status, "ok")))
    .where(and(eq(e.slug, slug), seedFilter()))
    .limit(1);
  if (!row) return null;

  const occVenue = sql`coalesce(${o.venueId}, ${e.venueId})`;
  const [occurrences, cats, saves, srcs, venuePicture, film, match] = await Promise.all([
    db
      .select({
        id: o.id,
        startsAt: o.startsAt,
        endsAt: o.endsAt,
        allDay: o.allDay,
        status: o.status,
        priceMin: sql<number | null>`coalesce(${o.priceMin}, ${e.priceMin})`,
        priceMax: sql<number | null>`coalesce(${o.priceMax}, ${e.priceMax})`,
        // Only a real ticket link counts; the event URL may be an article or a calendar page.
        ticketUrl: o.ticketUrl,
        soldOut: o.soldOut,
        onSaleAt: o.onSaleAt,
        venueName: v.name,
        venueSlug: v.slug,
      })
      .from(o)
      .innerJoin(e, eq(e.id, o.eventId))
      .leftJoin(v, eq(v.id, occVenue))
      // Today's all-day listing began at 00:00 and is still on today.
      .where(and(eq(o.eventId, row.event.id), ne(o.status, "cancelled"), or(gte(o.startsAt, now), and(eq(o.allDay, true), gte(o.startsAt, startOfDay(now))))))
      .orderBy(asc(o.startsAt)),
    db
      .select({ slug: categories.slug, name: categories.name })
      .from(eventCategories)
      .innerJoin(categories, eq(categories.id, eventCategories.categoryId))
      .where(eq(eventCategories.eventId, row.event.id))
      .orderBy(asc(categories.sortOrder)),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(savedEvents)
      .where(eq(savedEvents.eventId, row.event.id)),
    db
      .select({ name: sources.sourceName, url: sources.url })
      .from(sources)
      .where(and(eq(sources.eventId, row.event.id), eq(sources.kind, "event")))
      .orderBy(asc(sources.firstSeenAt)),
    row.venue?.imageId ? db.select().from(images).where(and(eq(images.id, row.venue.imageId), eq(images.status, "ok"))).limit(1).then((r) => r[0] ?? null) : Promise.resolve(null),
    row.event.filmId ? db.execute<{ id: string; key: string; title: string; original_title: string | null; runtime_minutes: number | null; age_rating: string | null; genres: string[]; dubbed: boolean; subtitles: string | null }>(sql`select * from films where id = ${row.event.filmId}`).then((r) => r.rows[0] ?? null) : Promise.resolve(null),
    row.event.kind === "match" ? db.execute<Record<string, unknown>>(sql`select ${matchSql} as match from ${e} where ${e.id} = ${row.event.id}`).then((r) => (r.rows[0]?.match as Record<string, unknown> | null) ?? null) : Promise.resolve(null),
  ]);

  const shapedMatch = match ? shape({ match } as Raw).match : null;
  return {
    ...row,
    event: { ...row.event, url: safeLinkHref(row.event.url) },
    venue: row.venue ? { ...row.venue, url: safeLinkHref(row.venue.url) } : null,
    organizer: row.organizer ? { ...row.organizer, url: safeLinkHref(row.organizer.url) } : null,
    picture: pictureFrom(row.picture),
    venuePicture: committedPhoto(row.venue?.name) ?? pictureFrom(venuePicture),
    occurrences: occurrences.map((x) => ({ ...x, allDay: startTimeUnconfirmed(x.startsAt, x.allDay, x.endsAt), ticketUrl: safeLinkHref(x.ticketUrl) })) as Occurrence[],
    categories: cats,
    saveCount: saves[0]?.n ?? 0,
    /** Where the listing came from, for attribution links. Seed rows are left out. */
    sources: srcs.filter((s) => !s.name.startsWith("seed-")).map((s) => ({ ...s, url: safeLinkHref(s.url) })),
    film,
    match: shapedMatch,
    /** The clock the query ran against, so renderers never read the clock themselves. */
    now,
  };
}

export type EventDetail = NonNullable<Awaited<ReturnType<typeof getEventBySlug>>>;

/**
 * Event plus every stored showing, including cancelled and past ones, so a plan page can say
 * that a chosen showing is past or cancelled and point at the next one.
 */
export async function getPlanEvent(slug: string, now = new Date()) {
  const db = getDb();
  const [row] = await db
    .select({ event: e, venue: v, picture: images, categorySlug: primaryCategorySql })
    .from(e)
    .leftJoin(v, eq(v.id, e.venueId))
    .leftJoin(images, and(eq(images.id, e.imageId), eq(images.status, "ok")))
    .where(and(eq(e.slug, slug), seedFilter()))
    .limit(1);
  if (!row) return null;
  const occVenue = sql`coalesce(${o.venueId}, ${e.venueId})`;
  const [occurrences, film] = await Promise.all([
    db
      .select({
        id: o.id,
        startsAt: o.startsAt,
        endsAt: o.endsAt,
        allDay: o.allDay,
        status: o.status,
        priceMin: sql<number | null>`coalesce(${o.priceMin}, ${e.priceMin})`,
        priceMax: sql<number | null>`coalesce(${o.priceMax}, ${e.priceMax})`,
        ticketUrl: o.ticketUrl,
        soldOut: o.soldOut,
        onSaleAt: o.onSaleAt,
        venueName: v.name,
        venueSlug: v.slug,
      })
      .from(o)
      .innerJoin(e, eq(e.id, o.eventId))
      .leftJoin(v, eq(v.id, occVenue))
      .where(eq(o.eventId, row.event.id))
      .orderBy(asc(o.startsAt)),
    row.event.filmId
      ? db.execute<{ runtime_minutes: number | null }>(sql`select runtime_minutes from films where id = ${row.event.filmId}`).then((r) => r.rows[0] ?? null)
      : Promise.resolve(null),
  ]);
  return {
    event: { ...row.event, url: safeLinkHref(row.event.url) },
    categorySlug: row.categorySlug,
    venue: row.venue ? { ...row.venue, url: safeLinkHref(row.venue.url) } : null,
    picture: pictureFrom(row.picture),
    occurrences: occurrences.map((x) => ({ ...x, ticketUrl: safeLinkHref(x.ticketUrl) })) as Occurrence[],
    runtimeMinutes: film?.runtime_minutes ?? null,
    now,
  };
}

/** Upcoming events sharing a category, most shared categories first. */
export async function getSimilarEvents(eventId: string, categorySlugs: string[], limit = 8): Promise<EventSummary[]> {
  if (categorySlugs.length === 0) return [];
  const db = getDb();
  const ids = await db
    .select({ id: eventCategories.eventId, shared: sql<number>`count(*)::int` })
    .from(eventCategories)
    .innerJoin(categories, eq(categories.id, eventCategories.categoryId))
    .where(and(inArray(categories.slug, categorySlugs), ne(eventCategories.eventId, eventId)))
    .groupBy(eventCategories.eventId)
    .orderBy(desc(sql`count(*)`))
    .limit(40);
  if (ids.length === 0) return [];
  const rank = new Map(ids.map((r, i) => [r.id, i]));
  const pool = await searchEvents({ sort: "dags", page: 1, limit: 60, kinds: ["event", "film", "match", "exhibition", "programme"] });
  return pool.items
    .filter((x) => rank.has(x.id))
    .sort((a, b) => rank.get(a.id)! - rank.get(b.id)! || a.nextStart.getTime() - b.nextStart.getTime())
    .slice(0, limit);
}

/** Every slug with an upcoming occurrence, for sitemap and static params. */
export async function listEventSlugs(now = new Date()) {
  const db = getDb();
  return db
    .selectDistinct({ slug: e.slug, updatedAt: e.updatedAt })
    .from(e)
    .innerJoin(o, and(eq(o.eventId, e.id), ne(o.status, "cancelled"), gte(o.startsAt, now)))
    .where(and(ne(e.status, "cancelled"), seedFilter()));
}

export async function getEventsByIds(ids: string[], now = new Date()): Promise<EventSummary[]> {
  if (ids.length === 0) return [];
  // Same shape as search, without a time window filter so past saves still show.
  const db = getDb();
  const rows = await db
    .select({
      ...summaryColumns(),
      nextStart: sql`coalesce(min(${o.startsAt}) filter (where ${o.startsAt} >= ${now}), max(${o.startsAt}))`.mapWith(o.startsAt),
      allDay: sql<boolean | null>`coalesce((array_agg(${unconfirmedStart} order by ${o.startsAt}) filter (where ${o.startsAt} >= ${now}))[1], (array_agg(${unconfirmedStart} order by ${o.startsAt} desc))[1])`,
      starts: sql<string[]>`(array_agg(${o.startsAt}::text order by ${o.startsAt}) filter (where ${o.startsAt} >= ${now}))[1:12]`,
      untimed: sql<string[] | null>`(array_agg(${o.startsAt}::text order by ${o.startsAt}) filter (where ${o.startsAt} >= ${now} and ${unconfirmedStart}))[1:12]`,
      occurrenceCount: sql<number>`(count(${o.id}) filter (where ${o.startsAt} >= ${now}))::int`,
    })
    .from(e)
    .innerJoin(o, and(eq(o.eventId, e.id), ne(o.status, "cancelled")))
    .leftJoin(v, eq(v.id, e.venueId))
    .where(inArray(e.id, ids))
    .groupBy(e.id, v.id);
  return rows.map((r) => shape(r as Raw));
}

/** "Val ritstjórnar": pinned events with an upcoming showing, most recently pinned first. */
export async function listPinned(limit = 10, now = new Date()): Promise<EventSummary[]> {
  const db = getDb();
  const rows = await db
    .select({ id: e.id, pinnedAt: e.pinnedAt })
    .from(e)
    .where(and(sql`${e.pinnedAt} is not null`, ne(e.status, "cancelled"), seedFilter(), sql`exists (select 1 from ${o} where ${o.eventId} = ${e.id} and ${o.status} <> 'cancelled' and ${o.startsAt} >= ${now})`))
    .orderBy(desc(e.pinnedAt))
    .limit(limit);
  if (rows.length === 0) return [];
  const order = new Map(rows.map((r, i) => [r.id, i]));
  const items = await getEventsByIds(rows.map((r) => r.id), now);
  return items.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
}

/** Festivals an event belongs to, for the event page. */
export async function getEventFestivals(eventId: string) {
  const r = await getDb().execute<{ slug: string; name: string }>(sql`
    select f.slug, f.name from festival_events fe join festivals f on f.id = fe.festival_id
    where fe.event_id = ${eventId} order by f.starts_on`);
  return r.rows;
}

/** Count of distinct upcoming events (all kinds), for the header line. */
export async function countUpcoming(now = new Date()): Promise<number> {
  const r = await getDb().execute<{ n: number }>(sql`
    select count(distinct e.id)::int as n from events e join event_occurrences o on o.event_id = e.id
    where o.status <> 'cancelled' and o.starts_at >= ${now} and e.status <> 'cancelled' ${hideSeedEvents() ? sql`and not e.is_seed` : sql``}`);
  return Number(r.rows[0]?.n ?? 0);
}

export const todayKey = (now = new Date()) => isoDay(startOfDay(now));
