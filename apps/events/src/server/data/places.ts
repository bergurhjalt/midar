import "server-only";
import { categories, eventCategories, eventOccurrences as o, events as e, getDb, venues } from "@midar/db";
import { hideSeedEvents } from "@/lib/seed";
import { and, asc, desc, eq, gte, ne, sql } from "drizzle-orm";

const upcoming = (now: Date) => and(eq(o.eventId, e.id), ne(o.status, "cancelled"), gte(o.startsAt, now));

export type VenueSummary = {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  imageUrl: string | null;
  lat: number | null;
  lng: number | null;
  upcomingCount: number;
};

/** All venues, busiest first. Venues with nothing on still show (count 0). */
/** Dev seed events drop out of every public list when HIDE_SEED_EVENTS is set. */
const seedFilter = () => (hideSeedEvents() ? eq(e.isSeed, false) : undefined);

export async function listVenues(now = new Date()): Promise<VenueSummary[]> {
  const db = getDb();
  return db
    .select({
      id: venues.id,
      slug: venues.slug,
      name: venues.name,
      city: venues.city,
      imageUrl: venues.imageUrl,
      lat: venues.lat,
      lng: venues.lng,
      upcomingCount: sql<number>`count(distinct ${o.eventId})::int`,
    })
    .from(venues)
    .leftJoin(e, and(eq(e.venueId, venues.id), ne(e.status, "cancelled"), seedFilter()))
    .leftJoin(o, upcoming(now))
    .where(eq(venues.isPlaceholder, false))
    .groupBy(venues.id)
    .orderBy(desc(sql`count(distinct ${o.eventId})`), asc(venues.name));
}

export async function getVenueBySlug(slug: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(venues)
    .where(and(eq(venues.slug, slug), eq(venues.isPlaceholder, false)))
    .limit(1);
  return row ?? null;
}

export type CategorySummary = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  upcomingCount: number;
};

export async function listCategories(now = new Date()): Promise<CategorySummary[]> {
  const db = getDb();
  return db
    .select({
      id: categories.id,
      slug: categories.slug,
      name: categories.name,
      description: categories.description,
      imageUrl: categories.imageUrl,
      upcomingCount: sql<number>`count(distinct ${o.eventId})::int`,
    })
    .from(categories)
    .leftJoin(eventCategories, eq(eventCategories.categoryId, categories.id))
    .leftJoin(e, and(eq(e.id, eventCategories.eventId), ne(e.status, "cancelled"), seedFilter()))
    .leftJoin(o, upcoming(now))
    .groupBy(categories.id)
    .orderBy(asc(categories.sortOrder), asc(categories.name));
}

export async function getCategoryBySlug(slug: string) {
  const db = getDb();
  const [row] = await db.select().from(categories).where(eq(categories.slug, slug)).limit(1);
  return row ?? null;
}

/** Distinct venue cities with an upcoming event, busiest first. For the city filter. */
export async function listCities(now = new Date()): Promise<{ city: string; count: number }[]> {
  const db = getDb();
  const rows = await db
    .select({ city: venues.city, count: sql<number>`count(distinct ${e.id})::int` })
    .from(venues)
    .innerJoin(e, and(eq(e.venueId, venues.id), ne(e.status, "cancelled"), seedFilter()))
    .innerJoin(o, upcoming(now))
    .where(sql`${venues.city} is not null`)
    .groupBy(venues.city)
    .orderBy(desc(sql`count(distinct ${e.id})`), asc(venues.city));
  return rows.filter((r): r is { city: string; count: number } => r.city !== null);
}
