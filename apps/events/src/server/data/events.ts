import "server-only";
import {
  categories,
  eventCategories,
  eventOccurrences as o,
  events as e,
  getDb,
  organizers,
  savedEvents,
  sources,
  venues as v,
} from "@midar/db";
import { and, asc, desc, eq, gte, inArray, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { resolveRange, type EventFilters } from "@/lib/filters";
import { hideSeedEvents } from "@/lib/seed";

export const KIDS_CATEGORY = "fjolskyldan";
const NEW_ON_SALE_DAYS = 7;

/** One card per event, summarising its occurrences inside the requested window. */
export type EventSummary = {
  id: string;
  slug: string;
  title: string;
  titleEn: string | null;
  imageUrl: string | null;
  isFree: boolean;
  venueName: string | null;
  venueSlug: string | null;
  venueCity: string | null;
  lat: number | null;
  lng: number | null;
  nextStart: Date;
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
  /** First category by taxonomy order; picks the fallback artwork when there is no image. */
  categorySlug: string | null;
  /** Popularity over the last 7 days from real signals (saves, detail views, ticket clicks). */
  score: number;
  /** Editorial weight for date rails (events.importance). */
  importance: number;
};

export type SearchResult = { items: EventSummary[]; hasMore: boolean; page: number };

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
const primaryCategorySql = sql<string | null>`(select c.slug from event_categories ec join categories c on c.id = ec.category_id
  where ec.event_id = ${e.id} order by c.sort_order limit 1)`;

function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

function hasCategory(slug: string): SQL {
  return sql`exists (select 1 from ${eventCategories} join ${categories} on ${categories.id} = ${eventCategories.categoryId}
    where ${eventCategories.eventId} = ${e.id} and ${categories.slug} = ${slug})`;
}

export async function searchEvents(f: EventFilters, now = new Date()): Promise<SearchResult> {
  const db = getDb();
  const range = resolveRange(f, now);

  const occJoin = and(
    eq(o.eventId, e.id),
    ne(o.status, "cancelled"),
    gte(o.startsAt, range.from),
    range.to ? lt(o.startsAt, range.to) : undefined,
  );

  const where: (SQL | undefined)[] = [ne(e.status, "cancelled"), seedFilter()];
  if (f.q) {
    const pattern = `%${escapeLike(f.q.toLowerCase())}%`;
    where.push(
      sql`unaccent(lower(concat_ws(' ', ${e.title}, ${e.description}, ${v.name}, ${v.city}))) like unaccent(${pattern})`,
    );
  }
  if (f.category) where.push(hasCategory(f.category));
  if (f.kids) where.push(hasCategory(KIDS_CATEGORY));
  if (f.venue) where.push(eq(v.slug, f.venue));
  if (f.city) where.push(sql`unaccent(lower(${v.city})) = unaccent(lower(${f.city}))`);
  if (f.free) where.push(or(eq(e.isFree, true), sql`${o.priceMax} = 0`));

  const nextStart = sql`min(${o.startsAt})`.mapWith(o.startsAt);
  const latestOnSale = sql`max(${o.onSaleAt})`.mapWith(o.onSaleAt);
  const minPrice = sql<number | null>`min(coalesce(${o.priceMin}, ${e.priceMin}))`;

  const order = {
    dags: [asc(nextStart), asc(e.title)],
    vinsaelt: [desc(scoreSql), desc(e.importance), asc(nextStart)],
    mikilvaegt: [desc(e.importance), asc(nextStart), asc(e.title)],
    verd: [sql`${minPrice} asc nulls last`, asc(nextStart)],
    nytt: [sql`max(${o.onSaleAt}) desc nulls last`, asc(nextStart)],
  }[f.sort];

  const rows = await db
    .select({
      id: e.id,
      slug: e.slug,
      title: e.title,
      titleEn: e.titleEn,
      imageUrl: e.imageUrl,
      isFree: e.isFree,
      venueName: venueNameSql,
      venueSlug: venueSlugSql,
      venueCity: v.city,
      categorySlug: primaryCategorySql,
      lat: v.lat,
      lng: v.lng,
      nextStart,
      occurrenceCount: sql<number>`count(${o.id})::int`,
      priceMin: minPrice,
      priceMax: sql<number | null>`max(coalesce(${o.priceMax}, ${e.priceMax}))`,
      allSoldOut: sql<boolean>`bool_and(${o.soldOut})`,
      onSaleAt: sql`case when min(${o.onSaleAt}) > now() then min(${o.onSaleAt}) end`.mapWith(o.onSaleAt),
      latestOnSaleAt: latestOnSale,
      isNew: newOnSaleSql,
      score: scoreSql,
      importance: e.importance,
    })
    .from(e)
    .innerJoin(o, occJoin)
    .leftJoin(v, eq(v.id, e.venueId))
    .where(and(...where))
    .groupBy(e.id, v.id)
    .having(f.newOnSale ? newOnSaleSql : undefined)
    .orderBy(...order)
    .limit(f.limit + 1)
    .offset((f.page - 1) * f.limit);

  return { items: rows.slice(0, f.limit), hasMore: rows.length > f.limit, page: f.page };
}

/** Convenience for rails: first N matching events. */
export async function listEvents(partial: Partial<EventFilters>, limit = 8): Promise<EventSummary[]> {
  const r = await searchEvents({ sort: "dags", page: 1, ...partial, limit });
  return r.items;
}

export type Occurrence = {
  id: string;
  startsAt: Date;
  endsAt: Date | null;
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
    .select({ event: e, venue: v, organizer: organizers })
    .from(e)
    .leftJoin(v, eq(v.id, e.venueId))
    .leftJoin(organizers, eq(organizers.id, e.organizerId))
    .where(and(eq(e.slug, slug), seedFilter()))
    .limit(1);
  if (!row) return null;

  const occVenue = sql`coalesce(${o.venueId}, ${e.venueId})`;
  const [occurrences, cats, saves, srcs] = await Promise.all([
    db
      .select({
        id: o.id,
        startsAt: o.startsAt,
        endsAt: o.endsAt,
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
      .where(and(eq(o.eventId, row.event.id), ne(o.status, "cancelled"), gte(o.startsAt, now)))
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
  ]);

  return {
    ...row,
    occurrences: occurrences as Occurrence[],
    categories: cats,
    saveCount: saves[0]?.n ?? 0,
    /** Where the listing came from, for attribution links. Seed rows are left out. */
    sources: srcs.filter((s) => !s.name.startsWith("seed-")),
    /** The clock the query ran against, so renderers never read the clock themselves. */
    now,
  };
}

export type EventDetail = NonNullable<Awaited<ReturnType<typeof getEventBySlug>>>;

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
  const pool = await searchEvents({ sort: "dags", page: 1, limit: 60 });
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
  return db
    .select({
      id: e.id,
      slug: e.slug,
      title: e.title,
      titleEn: e.titleEn,
      imageUrl: e.imageUrl,
      isFree: e.isFree,
      venueName: venueNameSql,
      venueSlug: venueSlugSql,
      venueCity: v.city,
      categorySlug: primaryCategorySql,
      lat: v.lat,
      lng: v.lng,
      nextStart: sql`coalesce(min(${o.startsAt}) filter (where ${o.startsAt} >= ${now}), max(${o.startsAt}))`.mapWith(
        o.startsAt,
      ),
      occurrenceCount: sql<number>`(count(${o.id}) filter (where ${o.startsAt} >= ${now}))::int`,
      priceMin: sql<number | null>`min(coalesce(${o.priceMin}, ${e.priceMin}))`,
      priceMax: sql<number | null>`max(coalesce(${o.priceMax}, ${e.priceMax}))`,
      allSoldOut: sql<boolean>`bool_and(${o.soldOut})`,
      onSaleAt: sql`case when min(${o.onSaleAt}) > now() then min(${o.onSaleAt}) end`.mapWith(o.onSaleAt),
      latestOnSaleAt: sql`max(${o.onSaleAt})`.mapWith(o.onSaleAt),
      isNew: newOnSaleSql,
      score: scoreSql,
      importance: e.importance,
    })
    .from(e)
    .innerJoin(o, and(eq(o.eventId, e.id), ne(o.status, "cancelled")))
    .leftJoin(v, eq(v.id, e.venueId))
    .where(inArray(e.id, ids))
    .groupBy(e.id, v.id);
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
