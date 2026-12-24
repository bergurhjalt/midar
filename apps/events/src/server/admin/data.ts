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
  venues,
  type EventStatus,
} from "@midar/db";
import { LOCKABLE_EVENT_FIELDS } from "@midar/ingest";
import { and, asc, desc, eq, gte, ne, sql } from "drizzle-orm";
import { shortId, slugify } from "@/lib/slug";

export type WritableStatus = Exclude<EventStatus, "sold_out">;

const PAGE = 50;

function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

// ---------------------------------------------------------------------------
// Overview

export async function adminCounts() {
  const db = getDb();
  const [row] = await db.execute<{
    events: number;
    upcoming: number;
    venues: number;
    organizers: number;
    saves: number;
  }>(sql`select
      (select count(*) from ${e})::int as events,
      (select count(*) from ${o} where ${o.startsAt} >= now() and ${o.status} <> 'cancelled')::int as upcoming,
      (select count(*) from ${venues})::int as venues,
      (select count(*) from ${organizers})::int as organizers,
      (select count(*) from ${savedEvents})::int as saves`).then((r) => r.rows);
  const bySource = await db
    .select({
      sourceName: sources.sourceName,
      events: sql<number>`count(*) filter (where ${sources.kind} = 'event')::int`,
      venues: sql<number>`count(*) filter (where ${sources.kind} = 'venue')::int`,
      lastSeenAt: sql`max(${sources.lastSeenAt})`.mapWith(sources.lastSeenAt),
    })
    .from(sources)
    .where(sql`${sources.sourceName} <> 'venue-alias'`)
    .groupBy(sources.sourceName)
    .orderBy(asc(sources.sourceName));
  return { ...row!, bySource };
}

// ---------------------------------------------------------------------------
// Events

export type AdminEventRow = {
  id: string;
  title: string;
  slug: string;
  status: EventStatus;
  venueName: string | null;
  nextStart: Date | null;
  upcoming: number;
  sourceNames: string | null;
  updatedAt: Date;
};

export async function adminListEvents(q: string | undefined, page: number) {
  const db = getDb();
  const where = q
    ? sql`unaccent(lower(${e.title})) like unaccent(${`%${escapeLike(q.toLowerCase())}%`})`
    : undefined;
  const rows = await db
    .select({
      id: e.id,
      title: e.title,
      slug: e.slug,
      status: e.status,
      venueName: venues.name,
      nextStart: sql`(select min(oc.starts_at) from event_occurrences oc where oc.event_id = events.id and oc.starts_at >= now() and oc.status <> 'cancelled')`.mapWith(
        o.startsAt,
      ),
      upcoming: sql<number>`(select count(*) from event_occurrences oc where oc.event_id = events.id and oc.starts_at >= now() and oc.status <> 'cancelled')::int`,
      sourceNames: sql<string | null>`(select string_agg(s.source_name, ', ' order by s.source_name) from sources s where s.event_id = events.id)`,
      updatedAt: e.updatedAt,
    })
    .from(e)
    .leftJoin(venues, eq(venues.id, e.venueId))
    .where(where)
    .orderBy(desc(e.updatedAt))
    .limit(PAGE + 1)
    .offset((page - 1) * PAGE);
  return { items: rows.slice(0, PAGE) as AdminEventRow[], hasMore: rows.length > PAGE, page, pageSize: PAGE };
}

export async function adminGetEvent(id: string) {
  const db = getDb();
  const [event] = await db.select().from(e).where(eq(e.id, id)).limit(1);
  if (!event) return null;
  const [occurrences, cats, srcs] = await Promise.all([
    db
      .select({ occurrence: o, venueName: venues.name })
      .from(o)
      .leftJoin(venues, eq(venues.id, o.venueId))
      .where(eq(o.eventId, id))
      .orderBy(asc(o.startsAt)),
    db.select({ slug: categories.slug }).from(eventCategories).innerJoin(categories, eq(categories.id, eventCategories.categoryId)).where(eq(eventCategories.eventId, id)),
    db
      .select({ sourceName: sources.sourceName, externalId: sources.externalId, url: sources.url, lastSeenAt: sources.lastSeenAt })
      .from(sources)
      .where(and(eq(sources.eventId, id), eq(sources.kind, "event"))),
  ]);
  return {
    event,
    occurrences: occurrences.map((r) => ({ ...r.occurrence, venueName: r.venueName })),
    categorySlugs: cats.map((c) => c.slug),
    sources: srcs,
    /** Clock for "liðið" markers, so the page never reads it during render. */
    now: new Date(),
  };
}

export type EventInput = {
  id?: string;
  title: string;
  titleEn?: string;
  description?: string;
  imageUrl?: string;
  url?: string;
  status: WritableStatus;
  priceMin?: number;
  priceMax?: number;
  isFree: boolean;
  popularity: number;
  venueId?: string;
  organizerId?: string;
  categorySlugs: string[];
};

export async function upsertEvent(input: EventInput): Promise<string> {
  const db = getDb();
  const values = {
    title: input.title,
    titleEn: input.titleEn ?? null,
    description: input.description ?? null,
    imageUrl: input.imageUrl ?? null,
    url: input.url ?? null,
    status: input.status,
    priceMin: input.priceMin ?? null,
    priceMax: input.priceMax ?? null,
    isFree: input.isFree,
    popularity: input.popularity,
    venueId: input.venueId ?? null,
    organizerId: input.organizerId ?? null,
  };
  let id = input.id;
  if (id) {
    const [cur] = await db.select().from(e).where(eq(e.id, id)).limit(1);
    if (!cur) throw new Error("Viðburður fannst ekki.");
    // Every field the admin changes is locked against ingest until unlocked on the event page.
    const curCats = (await db.select({ slug: categories.slug }).from(eventCategories).innerJoin(categories, eq(categories.id, eventCategories.categoryId)).where(eq(eventCategories.eventId, id)))
      .map((c) => c.slug)
      .sort();
    // Compare loosely so a form round trip (CRLF, trailing whitespace) does not lock an untouched field.
    const norm = (v: unknown) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() || null : (v ?? null));
    const changed: string[] = [];
    for (const k of LOCKABLE_EVENT_FIELDS) {
      if (k === "categories") {
        if (curCats.join(",") !== [...input.categorySlugs].sort().join(",")) changed.push(k);
      } else if (k in values && norm((cur as Record<string, unknown>)[k]) !== norm((values as Record<string, unknown>)[k])) changed.push(k);
    }
    const lockedFields = [...new Set([...cur.lockedFields, ...changed])];
    await db.update(e).set({ ...values, lockedFields }).where(eq(e.id, id));
  } else {
    const [row] = await db
      .insert(e)
      .values({ ...values, slug: `${slugify(input.title)}-${shortId()}` })
      .returning({ id: e.id });
    id = row!.id;
  }
  const catRows = input.categorySlugs.length
    ? await db.select({ id: categories.id }).from(categories).where(sql`${categories.slug} in ${input.categorySlugs}`)
    : [];
  await db.delete(eventCategories).where(eq(eventCategories.eventId, id));
  if (catRows.length) await db.insert(eventCategories).values(catRows.map((c) => ({ eventId: id!, categoryId: c.id })));
  return id;
}

/** Hard delete. Occurrences, category links, source rows and saves cascade. */
export async function deleteEvent(id: string): Promise<void> {
  await getDb().delete(e).where(eq(e.id, id));
}

// ---------------------------------------------------------------------------
// Occurrences

export type OccurrenceInput = {
  id?: string;
  eventId: string;
  startsAt: Date;
  endsAt?: Date;
  venueId?: string;
  status: WritableStatus;
  priceMin?: number;
  priceMax?: number;
  ticketUrl?: string;
  soldOut: boolean;
  onSaleAt?: Date;
};

export async function upsertOccurrence(input: OccurrenceInput): Promise<void> {
  const db = getDb();
  if (input.endsAt && input.endsAt < input.startsAt) throw new Error("Lok mega ekki vera fyrir upphaf.");
  const values = {
    eventId: input.eventId,
    startsAt: input.startsAt,
    endsAt: input.endsAt ?? null,
    venueId: input.venueId ?? null,
    status: input.status,
    priceMin: input.priceMin ?? null,
    priceMax: input.priceMax ?? null,
    ticketUrl: input.ticketUrl ?? null,
    soldOut: input.soldOut,
    onSaleAt: input.onSaleAt ?? null,
    lastSeenAt: sql`now()`,
  };
  if (input.id) {
    const updated = await db.update(o).set(values).where(and(eq(o.id, input.id), eq(o.eventId, input.eventId))).returning({ id: o.id });
    if (updated.length === 0) throw new Error("Dagsetning fannst ekki.");
  } else {
    await db.insert(o).values(values).onConflictDoUpdate({ target: [o.eventId, o.startsAt], set: values });
  }
}

export async function deleteOccurrence(id: string, eventId: string): Promise<void> {
  await getDb().delete(o).where(and(eq(o.id, id), eq(o.eventId, eventId)));
}

// ---------------------------------------------------------------------------
// Venues, organizers, categories

export async function adminListVenues() {
  const db = getDb();
  return db
    .select({
      id: venues.id,
      name: venues.name,
      slug: venues.slug,
      city: venues.city,
      upcoming: sql<number>`(select count(distinct ev.id) from events ev join event_occurrences oc on oc.event_id = ev.id where ev.venue_id = venues.id and oc.starts_at >= now() and oc.status <> 'cancelled')::int`,
    })
    .from(venues)
    .orderBy(asc(venues.name));
}

export async function adminGetVenue(id: string) {
  const [row] = await getDb().select().from(venues).where(eq(venues.id, id)).limit(1);
  return row ?? null;
}

export type VenueInput = {
  id?: string;
  name: string;
  address?: string;
  postalCode?: string;
  city?: string;
  lat?: number;
  lng?: number;
  url?: string;
  description?: string;
  descriptionEn?: string;
  descriptionDe?: string;
  descriptionFr?: string;
  descriptionEs?: string;
  descriptionIt?: string;
  descriptionPl?: string;
  descriptionZh?: string;
  descriptionJa?: string;
  imageUrl?: string;
};

function venueI18n(input: VenueInput) {
  const entries = { en: input.descriptionEn, de: input.descriptionDe, fr: input.descriptionFr, es: input.descriptionEs, it: input.descriptionIt, pl: input.descriptionPl, zh: input.descriptionZh, ja: input.descriptionJa };
  const out = Object.fromEntries(Object.entries(entries).filter(([, text]) => text));
  return Object.keys(out).length ? out : null;
}

export async function upsertVenue(input: VenueInput): Promise<string> {
  const db = getDb();
  const values = {
    name: input.name,
    address: input.address ?? null,
    postalCode: input.postalCode ?? null,
    city: input.city ?? null,
    lat: input.lat ?? null,
    lng: input.lng ?? null,
    url: input.url ?? null,
    description: input.description ?? null,
    descriptionI18n: venueI18n(input),
    imageUrl: input.imageUrl ?? null,
  };
  if (input.id) {
    const updated = await db.update(venues).set(values).where(eq(venues.id, input.id)).returning({ id: venues.id });
    if (updated.length === 0) throw new Error("Staður fannst ekki.");
    return input.id;
  }
  const [row] = await db.insert(venues).values({ ...values, slug: slugify(input.name) }).returning({ id: venues.id });
  return row!.id;
}

export async function adminListOrganizers() {
  const db = getDb();
  return db
    .select({
      id: organizers.id,
      name: organizers.name,
      url: organizers.url,
      email: organizers.email,
      events: sql<number>`(select count(*) from events ev where ev.organizer_id = organizers.id)::int`,
    })
    .from(organizers)
    .orderBy(asc(organizers.name));
}

export async function adminGetOrganizer(id: string) {
  const [row] = await getDb().select().from(organizers).where(eq(organizers.id, id)).limit(1);
  return row ?? null;
}

export type OrganizerInput = { id?: string; name: string; url?: string; email?: string };

export async function upsertOrganizer(input: OrganizerInput): Promise<string> {
  const db = getDb();
  const values = { name: input.name, url: input.url ?? null, email: input.email ?? null };
  if (input.id) {
    const updated = await db.update(organizers).set(values).where(eq(organizers.id, input.id)).returning({ id: organizers.id });
    if (updated.length === 0) throw new Error("Skipuleggjandi fannst ekki.");
    return input.id;
  }
  const [row] = await db.insert(organizers).values({ ...values, slug: slugify(input.name) }).returning({ id: organizers.id });
  return row!.id;
}

export async function adminListCategories() {
  return getDb().select({ id: categories.id, slug: categories.slug, name: categories.name }).from(categories).orderBy(asc(categories.sortOrder));
}

/** Upcoming occurrences count, used in the dashboard wording. */
export async function upcomingOccurrenceCount(): Promise<number> {
  const [row] = await getDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(o)
    .where(and(gte(o.startsAt, sql`now()`), ne(o.status, "cancelled")));
  return row?.n ?? 0;
}
