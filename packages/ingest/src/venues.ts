import { getDb, venues, type Database } from "@midar/db";
import { dice, distanceMeters, normalize } from "./text";
import type { IngestVenue } from "./types";

export type VenueRow = { id: string; name: string; slug: string; city: string | null; lat: number | null; lng: number | null };

/** Words that differ between sources naming the same place. */
const STOP = new Set(["i", "a", "the", "reykjavik", "reykjavík", "kopavogi", "kopavogur", "hafnarfirdi", "hafnarfjordur", "akureyri", "og", "hall", "salur", "salurinn"]);
/** Word prefixes dropped too ("menningarhúsið Hof" → "hof", "tónlistarhúsið Harpa" → "harpa"). */
const STOP_PREFIX = ["menningarhus", "tonlistarhus", "tonlistar", "radstefnuhus", "felagsheimili"];

/** Comparable key: folded, stop words dropped, anything after " - ", ",", " / " or "(" (halls, addresses, translations) dropped. */
export function venueKey(name: string): string {
  const head = name.split(/\s+[-–—/]\s+|,|\s*\(/)[0] ?? name;
  const words = normalize(head)
    .split(" ")
    .filter((w) => w && !STOP.has(w) && !STOP_PREFIX.some((p) => w.startsWith(p)));
  // Never reduce a name to nothing ("Salurinn" alone must still be matchable).
  return words.length ? words.join(" ") : normalize(head);
}

/**
 * Fuzzy matcher over the existing venues table, loaded once per run and extended as venues
 * are created. Exact key, then coordinates, then name similarity.
 */
export class VenueMatcher {
  private rows: VenueRow[];
  private byKey = new Map<string, VenueRow>();

  constructor(rows: VenueRow[]) {
    this.rows = rows;
    for (const r of rows) this.index(r);
  }

  private index(r: VenueRow) {
    const k = venueKey(r.name);
    if (k && !this.byKey.has(k)) this.byKey.set(k, r);
    const slugKey = normalize(r.slug.replace(/-/g, " "));
    if (slugKey && !this.byKey.has(slugKey)) this.byKey.set(slugKey, r);
  }

  add(r: VenueRow) {
    this.rows.push(r);
    this.index(r);
  }

  match(v: IngestVenue): { row: VenueRow; how: string } | null {
    const key = venueKey(v.name);
    if (!key) return null;
    const exact = this.byKey.get(key);
    if (exact) return { row: exact, how: "name" };

    if (v.lat != null && v.lng != null) {
      let best: { row: VenueRow; d: number } | null = null;
      for (const r of this.rows) {
        if (r.lat == null || r.lng == null) continue;
        const d = distanceMeters(v.lat, v.lng, r.lat, r.lng);
        if (d <= 150 && (!best || d < best.d)) best = { row: r, d };
      }
      if (best && dice(key, venueKey(best.row.name)) >= 0.4) return { row: best.row, how: `within ${Math.round(best.d)} m` };
    }

    let bestSim: { row: VenueRow; s: number } | null = null;
    for (const r of this.rows) {
      const s = dice(key, venueKey(r.name));
      if (s >= 0.88 && (!bestSim || s > bestSim.s)) bestSim = { row: r, s };
    }
    if (bestSim) {
      const sameCity = !v.city || !bestSim.row.city || normalize(v.city) === normalize(bestSim.row.city);
      if (sameCity) return { row: bestSim.row, how: `similar (${bestSim.s.toFixed(2)})` };
    }
    return null;
  }
}

export async function loadVenueMatcher(db: Database = getDb()): Promise<VenueMatcher> {
  const rows = await db.select({ id: venues.id, name: venues.name, slug: venues.slug, city: venues.city, lat: venues.lat, lng: venues.lng }).from(venues);
  return new VenueMatcher(rows);
}
