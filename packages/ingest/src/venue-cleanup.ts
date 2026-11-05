import { getDb, sources, venues, type Database } from "@midar/db";
import { and, eq, sql } from "drizzle-orm";
import { normalize } from "./text";
import { classifyVenue, ensurePlaceholder, loadVenueMatcher, VENUE_ALIAS_SOURCE, venueKey } from "./venues";

/**
 * Approved venues whose name is a known alias of another approved venue ("Heimur íslenskrar
 * tónlistar" is an exhibition inside Harpa; "The Nordic House" is Norræna húsið) are merged into
 * it. Run from `fix-data`; the normal cleanup only looks at venues waiting for review.
 */
export async function mergeAliasVenues(db: Database = getDb(), log: (m: string) => void = () => {}): Promise<number> {
  const rows = await db.select({ id: venues.id, name: venues.name, createdAt: venues.createdAt }).from(venues).where(eq(venues.isPlaceholder, false)).orderBy(venues.createdAt);
  const byKey = new Map<string, { id: string; name: string }>();
  let merged = 0;
  for (const v of rows) {
    const key = venueKey(v.name);
    const plain = normalize(v.name.split(/\s+[-–—/]\s+|,|\s*\(/)[0] ?? v.name);
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, v);
      continue;
    }
    // Only an alias (the key differs from the plain folded name) merges here; same-named venues are the matcher's business.
    if (existing.id !== v.id && key !== plain) {
      await mergeVenueInto(db, v.id, existing.id);
      merged++;
      log(`venue "${v.name}" merged into "${existing.name}" (alias)`);
    }
  }
  return merged;
}

/**
 * Keeps the venue review queue to real decisions. For every venue flagged for review:
 *   1. a bare town or street address becomes (merges into) an "Óþekktur staður" placeholder;
 *   2. a venue that matches an approved one (name key, alias, same spot within 40 m, similar
 *      name in the same town) is merged into it;
 *   3. a venue with no approved venue even half as similar by name is approved: it is simply new;
 *   4. what is left (a plausible but uncertain match) stays in the queue with a suggestion.
 */
export type VenueCleanupReport = { placeholders: number; merged: number; approved: number; remaining: number };

/** Distinctive-name similarity at or above which a human decides. */
const AMBIGUOUS = 0.6;

export async function cleanupVenues(db: Database = getDb(), log: (m: string) => void = () => {}): Promise<VenueCleanupReport> {
  const report: VenueCleanupReport = { placeholders: 0, merged: 0, approved: 0, remaining: 0 };
  const pending = await db
    .select({ id: venues.id, name: venues.name, city: venues.city, address: venues.address, lat: venues.lat, lng: venues.lng, createdAt: venues.createdAt })
    .from(venues)
    .where(eq(venues.needsReview, true))
    .orderBy(venues.createdAt);
  if (pending.length === 0) return report;
  const matcher = await loadVenueMatcher(db, { approvedOnly: true });

  for (const v of pending) {
    const cls = classifyVenue(v);
    if (cls.kind === "placeholder") {
      const target = await ensurePlaceholder(db, { address: cls.address ?? v.address, city: cls.city ?? v.city });
      await mergeVenueInto(db, v.id, target);
      report.placeholders++;
      log(`venue "${v.name}" is not a venue; now ${[cls.address, cls.city].filter(Boolean).join(", ") || "unknown place"}`);
      continue;
    }
    const m = matcher.match(v, v.id);
    if (m) {
      await mergeVenueInto(db, v.id, m.row.id);
      report.merged++;
      log(`venue "${v.name}" merged into "${m.row.name}" (${m.how})`);
      continue;
    }
    const near = matcher.nearest(v.name, v.id);
    // Both towns known and different: not the same place, whatever the names share.
    const otherTown = near && v.city && near.row.city && normalize(v.city) !== normalize(near.row.city);
    if (!near || near.s < AMBIGUOUS || otherTown) {
      await db.update(venues).set({ needsReview: false }).where(eq(venues.id, v.id));
      // Later venues in this pass may match it by name (coordinates outside Iceland are ignored, so no 0,0 magnets).
      matcher.add({ id: v.id, name: v.name, slug: "", city: v.city, lat: v.lat, lng: v.lng });
      report.approved++;
      continue;
    }
    report.remaining++;
  }
  return report;
}

/** Merge a venue into another: repoint events, occurrences and source rows, fill empty fields, delete it. */
export async function mergeVenueInto(db: Database, id: string, targetId: string): Promise<void> {
  if (id === targetId) return;
  const [target] = await db.select({ id: venues.id }).from(venues).where(eq(venues.id, targetId)).limit(1);
  if (!target) throw new Error("Markstaður fannst ekki.");
  // Remember the merged name so the next ingest run maps it straight to the target instead of recreating it.
  const [from] = await db.select({ name: venues.name, isPlaceholder: venues.isPlaceholder }).from(venues).where(eq(venues.id, id)).limit(1);
  if (from && !from.isPlaceholder) {
    const key = venueKey(from.name);
    if (key) {
      await db
        .insert(sources)
        .values({ sourceName: VENUE_ALIAS_SOURCE, kind: "venue", externalId: key, venueId: targetId, raw: { name: from.name } })
        .onConflictDoUpdate({ target: [sources.sourceName, sources.kind, sources.externalId], set: { venueId: targetId } });
    }
  }
  await db.execute(sql`update events set venue_id = ${targetId} where venue_id = ${id}`);
  await db.execute(sql`update event_occurrences set venue_id = ${targetId} where venue_id = ${id}`);
  await db.execute(sql`
    update venues t set
      address = coalesce(t.address, s.address), postal_code = coalesce(t.postal_code, s.postal_code), city = coalesce(t.city, s.city),
      lat = coalesce(t.lat, s.lat), lng = coalesce(t.lng, s.lng), url = coalesce(t.url, s.url),
      description = coalesce(t.description, s.description), image_url = coalesce(t.image_url, s.image_url)
    from venues s where t.id = ${targetId} and s.id = ${id} and not t.is_placeholder`);
  // Source rows move too, unless the target already has one with the same key (then the duplicate link is dropped).
  await db.execute(sql`
    delete from sources s where s.venue_id = ${id} and exists (
      select 1 from sources t where t.venue_id = ${targetId} and t.source_name = s.source_name and t.kind = s.kind and t.external_id = s.external_id)`);
  await db.update(sources).set({ venueId: targetId }).where(and(eq(sources.venueId, id), eq(sources.kind, "venue")));
  await db.delete(venues).where(eq(venues.id, id));
}
