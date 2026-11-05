import { geocodeCache, getDb, venues, type Database } from "@midar/db";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import { regionFor } from "./regions";
import { normalize } from "./text";
import { inIceland } from "./venues";

/**
 * Coordinates. Every lat/lng is checked against Iceland's bounding box at ingest (venues.ts
 * inIceland); anything outside is dropped. Venues without coordinates are geocoded from their
 * address and town with Nominatim, politely: one request per second, a contact User-Agent,
 * `countrycodes=is`, and every answer cached in geocode_cache so an address is asked once.
 * Nominatim's usage policy allows this volume (a few dozen lookups per run at most).
 */

const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = process.env.INGEST_USER_AGENT ?? "midar-ingest/0.1 (+https://midar.is; geocoding venues; contact via site)";
let lastRequest = 0;

async function politeFetch(url: string): Promise<Response> {
  const wait = lastRequest + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastRequest = Date.now();
  return fetch(url, { headers: { "user-agent": USER_AGENT, accept: "application/json", "accept-language": "is,en" }, signal: AbortSignal.timeout(20_000) });
}

export type GeoHit = { lat: number; lng: number; displayName: string } | null;

/** One Nominatim lookup, cached. Returns null (and caches the miss) when nothing in Iceland matches. */
export async function geocode(db: Database, query: string): Promise<GeoHit> {
  const key = normalize(query).slice(0, 200);
  if (!key) return null;
  const [cached] = await db.select().from(geocodeCache).where(eq(geocodeCache.query, key)).limit(1);
  if (cached) return cached.lat != null && cached.lng != null ? { lat: cached.lat, lng: cached.lng, displayName: cached.displayName ?? "" } : null;
  const url = `${NOMINATIM}?format=jsonv2&limit=1&countrycodes=is&q=${encodeURIComponent(query)}`;
  const res = await politeFetch(url);
  if (res.status === 429 || res.status >= 500) throw new Error(`Nominatim ${res.status}`);
  const rows = res.ok ? ((await res.json()) as { lat: string; lon: string; display_name: string }[]) : [];
  const first = rows[0];
  const hit = first && inIceland(Number(first.lat), Number(first.lon)) ? { lat: Number(first.lat), lng: Number(first.lon), displayName: first.display_name } : null;
  await db
    .insert(geocodeCache)
    .values({ query: key, lat: hit?.lat ?? null, lng: hit?.lng ?? null, displayName: hit?.displayName ?? null })
    .onConflictDoUpdate({ target: geocodeCache.query, set: { lat: hit?.lat ?? null, lng: hit?.lng ?? null, displayName: hit?.displayName ?? null, fetchedAt: new Date() } });
  return hit;
}

export type GeocodeReport = { invalidCleared: number; tried: number; found: number; failed: number; regions: number };

/**
 * 1. Null out any coordinates outside Iceland. 2. Geocode venues without coordinates: by address, else
 * by name and town, else by name alone for real venues (never a placeholder without an address; a bare
 * town would land on the town centre and put a pin where the event is not). 3. Fill venues.region from the town.
 */
export async function geocodeVenues(db: Database = getDb(), opts: { limit?: number; deadline?: number; log?: (m: string) => void } = {}): Promise<GeocodeReport> {
  const log = opts.log ?? (() => {});
  const limit = opts.limit ?? 40;
  const deadline = opts.deadline ?? Date.now() + 90_000;
  const report: GeocodeReport = { invalidCleared: 0, tried: 0, found: 0, failed: 0, regions: 0 };

  const cleared = await db.execute(sql`
    update venues set lat = null, lng = null, geocode_status = null
    where (lat is not null or lng is not null)
      and not (lat between 63 and 67.2 and lng between -25 and -13)`);
  report.invalidCleared = cleared.rowCount ?? 0;
  if (report.invalidCleared) log(`geocode: cleared ${report.invalidCleared} coordinate pair(s) outside Iceland`);

  const todo = await db
    .select({ id: venues.id, name: venues.name, address: venues.address, city: venues.city, postalCode: venues.postalCode, isPlaceholder: venues.isPlaceholder })
    .from(venues)
    .where(
      and(
        or(isNull(venues.lat), isNull(venues.lng)),
        sql`${venues.geocodeStatus} is distinct from 'failed'`,
        // Real venues qualify by name alone (halls and pitches arrive without address or town); placeholders need an address.
        sql`(${venues.address} is not null or not ${venues.isPlaceholder})`,
        sql`exists (select 1 from events e join event_occurrences o on o.event_id = e.id where e.venue_id = ${venues.id} and o.starts_at >= now() - interval '1 day')`,
      ),
    )
    .orderBy(sql`(select count(*) from events e where e.venue_id = ${venues.id}) desc`)
    .limit(limit);

  for (const v of todo) {
    if (Date.now() > deadline) break;
    report.tried++;
    // Address first (precise), then the venue name with the town (Nominatim knows Harpa, Hof, Hallgrímskirkja).
    const queries = [
      v.address ? [v.address, v.postalCode, v.city].filter(Boolean).join(", ") : null,
      !v.isPlaceholder && v.city ? `${v.name}, ${v.city}` : null,
      !v.isPlaceholder && !v.city ? `${v.name}, Ísland` : null,
    ].filter((q): q is string => Boolean(q));
    let hit: GeoHit = null;
    try {
      for (const q of queries) {
        hit = await geocode(db, q);
        if (hit) break;
      }
    } catch (err) {
      log(`geocode: stopping, ${err instanceof Error ? err.message : String(err)}`);
      break;
    }
    if (hit) {
      await db.update(venues).set({ lat: hit.lat, lng: hit.lng, geocodeStatus: "ok", geocodedAt: new Date() }).where(eq(venues.id, v.id));
      report.found++;
    } else {
      await db.update(venues).set({ geocodeStatus: "failed", geocodedAt: new Date() }).where(eq(venues.id, v.id));
      report.failed++;
    }
  }

  // Regions from towns, for the "svæði" filter.
  const rows = await db.select({ id: venues.id, city: venues.city, postalCode: venues.postalCode }).from(venues).where(and(isNull(venues.region), sql`(${venues.city} is not null or ${venues.postalCode} is not null)`));
  for (const r of rows) {
    const region = regionFor(r.city, r.postalCode);
    if (region) {
      await db.update(venues).set({ region }).where(eq(venues.id, r.id));
      report.regions++;
    }
  }
  if (report.tried || report.regions) log(`geocode: ${report.found} of ${report.tried} venues placed, ${report.failed} not found, ${report.regions} regions set`);
  return report;
}
