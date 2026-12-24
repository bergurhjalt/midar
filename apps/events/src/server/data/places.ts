import type { Lang } from "@/lib/locale";
import { forLang } from "../../lib/say";
import "server-only";
import { safeLinkHref } from "@/lib/safe-url";
import { categories, eventCategories, eventOccurrences as o, events as e, getDb, images, venues } from "@midar/db";
import { and, asc, desc, eq, gte, ne, sql } from "drizzle-orm";
import { pictureFrom, type Picture } from "@/lib/images";
import { committedPhoto } from "@/lib/venue-photos";
import { displayName, placeName } from "@/lib/place-name";
import { hideSeedEvents } from "@/lib/seed";

const upcoming = (now: Date) => and(eq(o.eventId, e.id), ne(o.status, "cancelled"), gte(o.startsAt, now));

export type VenueSummary = {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  region: string | null;
  picture: Picture | null;
  lat: number | null;
  lng: number | null;
  upcomingCount: number;
};

/** Dev seed events drop out of every public list when HIDE_SEED_EVENTS is set. */
const seedFilter = () => (hideSeedEvents() ? eq(e.isSeed, false) : undefined);

const pictureSql = sql<Record<string, unknown> | null>`(select jsonb_build_object('variants', i.variants, 'width', i.width, 'height', i.height, 'dominant', i.dominant, 'sourceUrl', i.source_url, 'origin', i.origin, 'credit', i.credit, 'creditUrl', i.credit_url) from images i where i.id = ${venues.imageId} and i.status = 'ok')`;

/** All venues, busiest first. Venues with nothing on still show (count 0). */
export async function listVenues(now = new Date()): Promise<VenueSummary[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: venues.id,
      slug: venues.slug,
      name: venues.name,
      city: venues.city,
      region: venues.region,
      picture: pictureSql,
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
  return rows.map((r) => ({ ...r, name: displayName(r.name), city: placeName(r.city), picture: committedPhoto(r.name) ?? pictureFrom(r.picture as never) }));
}

export async function getVenueBySlug(slug: string) {
  const db = getDb();
  const [row] = await db
    .select({ venue: venues, picture: images })
    .from(venues)
    .leftJoin(images, and(eq(images.id, venues.imageId), eq(images.status, "ok")))
    .where(and(eq(venues.slug, slug), eq(venues.isPlaceholder, false)))
    .limit(1);
  if (!row) return null;
  const picture = committedPhoto(row.venue.name) ?? pictureFrom(row.picture);
  return { ...row.venue, url: safeLinkHref(row.venue.url), name: displayName(row.venue.name), city: placeName(row.venue.city), picture, credit: picture?.credit ?? null, creditUrl: safeLinkHref(picture?.creditUrl) };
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

const REGION_NAMES: Record<string, Record<Lang, string>> = {
  hofudborgarsvaedid: { is: "Höfuðborgarsvæðið", en: "Capital region", de: "Hauptstadtregion", fr: "Région de la capitale", es: "Área de la capital", it: "Area della capitale", pl: "Region stołeczny", zh: "首都地区", ja: "首都圏" },
  reykjanes: { is: "Reykjanes", en: "Reykjanes", de: "Reykjanes", fr: "Reykjanes", es: "Reykjanes", it: "Reykjanes", pl: "Reykjanes", zh: "雷克雅内斯", ja: "レイキャネス" },
  vesturland: { is: "Vesturland", en: "West", de: "Westisland", fr: "Ouest", es: "Oeste", it: "Ovest", pl: "Zachód", zh: "西部", ja: "西部" },
  vestfirdir: { is: "Vestfirðir", en: "Westfjords", de: "Westfjorde", fr: "Fjords de l'Ouest", es: "Fiordos del oeste", it: "Fiordi occidentali", pl: "Fiordy Zachodnie", zh: "西峡湾", ja: "西フィヨルド" },
  nordurland: { is: "Norðurland", en: "North", de: "Nordisland", fr: "Nord", es: "Norte", it: "Nord", pl: "Północ", zh: "北部", ja: "北部" },
  austurland: { is: "Austurland", en: "East", de: "Ostisland", fr: "Est", es: "Este", it: "Est", pl: "Wschód", zh: "东部", ja: "東部" },
  sudurland: { is: "Suðurland", en: "South", de: "Südisland", fr: "Sud", es: "Sur", it: "Sud", pl: "Południe", zh: "南部", ja: "南部" },
};
const REGION_ORDER = Object.keys(REGION_NAMES);

/** Regions with at least one upcoming event, in geographic order. */
export async function listRegions(lang: Lang, now = new Date()): Promise<{ slug: string; name: string; count: number }[]> {
  const db = getDb();
  const rows = await db
    .select({ region: venues.region, count: sql<number>`count(distinct ${e.id})::int` })
    .from(venues)
    .innerJoin(e, and(eq(e.venueId, venues.id), ne(e.status, "cancelled"), seedFilter()))
    .innerJoin(o, upcoming(now))
    .where(sql`${venues.region} is not null`)
    .groupBy(venues.region);
  return rows
    .filter((r): r is { region: string; count: number } => r.region !== null && r.region in REGION_NAMES)
    .sort((a, b) => REGION_ORDER.indexOf(a.region) - REGION_ORDER.indexOf(b.region))
    .map((r) => ({ slug: r.region, name: forLang(lang, REGION_NAMES[r.region]!), count: r.count }));
}
