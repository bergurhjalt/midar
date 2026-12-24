import {
  categories,
  eventCategories,
  eventOccurrences,
  events,
  getDb,
  occurrenceSources,
  organizers,
  sources,
  venues,
  type Database,
  type SourceKind,
} from "@midar/db";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { upsertFilm } from "./films";
import { upsertMatch } from "./matches";
import { regionFor } from "./regions";
import { contentHash, shortHash, slugify } from "./slug";
import { titleLanguage } from "./text";
import type { IngestEvent, IngestOrganizer, IngestResult, IngestVenue } from "./types";
import { classifyVenue, ensurePlaceholder, inIceland, VenueMatcher } from "./venues";

type SourceRef = { sourceName: string; kind: SourceKind; externalId: string };

export type UpsertOptions = {
  /** Shared across a run so venues created early in the run are matched later in it. */
  venues?: VenueMatcher;
  /** New venues get needs_review = true (default). The seed passes false. */
  flagNewVenues?: boolean;
  /**
   * Facts-only source (see policy.ts): never writes description on an existing event, so a
   * merged event keeps the organizer source's text. The listing's own image is written only
   * when the event still has none.
   */
  factsOnly?: boolean;
};

async function findSource(db: Database, ref: SourceRef) {
  const [row] = await db
    .select()
    .from(sources)
    .where(and(eq(sources.sourceName, ref.sourceName), eq(sources.kind, ref.kind), eq(sources.externalId, ref.externalId)))
    .limit(1);
  return row;
}

async function touchSource(db: Database, id: string) {
  await db.update(sources).set({ lastSeenAt: sql`now()` }).where(eq(sources.id, id));
}

async function linkSource(
  db: Database,
  ref: SourceRef,
  target: { eventId?: string; venueId?: string; organizerId?: string },
  extra: { url?: string; hash?: string; raw?: unknown } = {},
) {
  await db
    .insert(sources)
    .values({ ...ref, ...target, url: extra.url, contentHash: extra.hash, raw: extra.raw ?? null })
    .onConflictDoUpdate({
      target: [sources.sourceName, sources.kind, sources.externalId],
      set: { ...target, url: extra.url, contentHash: extra.hash, raw: extra.raw ?? null, lastSeenAt: sql`now()` },
    });
}

/**
 * Venue: 1) by (source, external_id); 2) fuzzy match on name / coordinates against existing
 * venues; 3) create, flagged for review. Existing rows only get empty fields filled in, so
 * admin edits and other sources are never overwritten.
 */
export async function upsertVenue(
  db: Database,
  sourceName: string,
  v: IngestVenue,
  opts: UpsertOptions = {},
): Promise<{ id: string; created: boolean }> {
  const ref = v.externalId ? { sourceName, kind: "venue" as const, externalId: v.externalId } : undefined;
  if (ref) {
    const existing = await findSource(db, ref);
    if (existing?.venueId) {
      await touchSource(db, existing.id);
      return { id: existing.venueId, created: false };
    }
  }
  const cls = classifyVenue(v);
  if (cls.kind === "placeholder") {
    const id = await ensurePlaceholder(db, { address: cls.address ?? v.address ?? null, city: cls.city ?? v.city ?? null });
    if (ref) await linkSource(db, ref, { venueId: id });
    return { id, created: false };
  }
  const matcher = opts.venues ?? new VenueMatcher(await db.select({ id: venues.id, name: venues.name, slug: venues.slug, city: venues.city, lat: venues.lat, lng: venues.lng }).from(venues));
  // Coordinates outside Iceland (0,0 for "unknown", swapped lat/lng) are never stored.
  const geo = inIceland(v.lat, v.lng) ? { lat: v.lat!, lng: v.lng! } : { lat: null, lng: null };
  const fill = {
    address: v.address ?? null,
    postalCode: v.postalCode ?? null,
    city: v.city ?? null,
    lat: geo.lat,
    lng: geo.lng,
    url: v.url ?? null,
    description: v.description ?? null,
    imageUrl: v.imageUrl ?? null,
    region: regionFor(v.city, v.postalCode),
    accessible: v.accessible ?? null,
  };
  const matched = matcher.match(v);
  if (matched) {
    await db
      .update(venues)
      .set({
        address: sql`coalesce(${venues.address}, ${fill.address})`,
        postalCode: sql`coalesce(${venues.postalCode}, ${fill.postalCode})`,
        city: sql`coalesce(${venues.city}, ${fill.city})`,
        lat: sql`coalesce(${venues.lat}, ${fill.lat})`,
        lng: sql`coalesce(${venues.lng}, ${fill.lng})`,
        url: sql`coalesce(${venues.url}, ${fill.url})`,
        description: sql`coalesce(${venues.description}, ${fill.description})`,
        imageUrl: sql`coalesce(${venues.imageUrl}, ${fill.imageUrl})`,
        region: sql`coalesce(${venues.region}, ${fill.region})`,
        accessible: sql`coalesce(${venues.accessible}, ${fill.accessible})`,
      })
      .where(eq(venues.id, matched.row.id));
    if (ref) await linkSource(db, ref, { venueId: matched.row.id });
    return { id: matched.row.id, created: false };
  }

  const slug = slugify(v.name) || `stadur-${shortHash(v.name)}`;
  const [row] = await db
    .insert(venues)
    .values({ name: v.name.trim(), slug, ...fill, needsReview: opts.flagNewVenues ?? true })
    // Same slug means the same place under a spelling the matcher missed: fill, do not overwrite.
    .onConflictDoUpdate({
      target: venues.slug,
      set: {
        address: sql`coalesce(${venues.address}, excluded.address)`,
        postalCode: sql`coalesce(${venues.postalCode}, excluded.postal_code)`,
        city: sql`coalesce(${venues.city}, excluded.city)`,
        lat: sql`coalesce(${venues.lat}, excluded.lat)`,
        lng: sql`coalesce(${venues.lng}, excluded.lng)`,
        url: sql`coalesce(${venues.url}, excluded.url)`,
        description: sql`coalesce(${venues.description}, excluded.description)`,
        imageUrl: sql`coalesce(${venues.imageUrl}, excluded.image_url)`,
        region: sql`coalesce(${venues.region}, excluded.region)`,
        accessible: sql`coalesce(${venues.accessible}, excluded.accessible)`,
      },
    })
    // xmax = 0 is true for a freshly inserted row, false when ON CONFLICT updated an existing one.
    .returning({ id: venues.id, name: venues.name, slug: venues.slug, city: venues.city, lat: venues.lat, lng: venues.lng, inserted: sql<boolean>`(xmax = 0)` });
  const created = row!.inserted;
  matcher.add({ id: row!.id, name: row!.name, slug: row!.slug, city: row!.city, lat: row!.lat, lng: row!.lng });
  if (ref) await linkSource(db, ref, { venueId: row!.id });
  return { id: row!.id, created };
}

export async function upsertOrganizer(db: Database, sourceName: string, o: IngestOrganizer): Promise<string> {
  const ref = o.externalId ? { sourceName, kind: "organizer" as const, externalId: o.externalId } : undefined;
  if (ref) {
    const existing = await findSource(db, ref);
    if (existing?.organizerId) {
      await touchSource(db, existing.id);
      return existing.organizerId;
    }
  }
  const { externalId: _externalId, ...fields } = o;
  const slug = slugify(o.name) || `skipuleggjandi-${shortHash(o.name)}`;
  const [row] = await db
    .insert(organizers)
    .values({ ...fields, slug })
    .onConflictDoUpdate({
      target: organizers.slug,
      set: {
        url: sql`coalesce(${organizers.url}, excluded.url)`,
        email: sql`coalesce(${organizers.email}, excluded.email)`,
      },
    })
    .returning({ id: organizers.id });
  const organizerId = row!.id;
  if (ref) await linkSource(db, ref, { organizerId });
  return organizerId;
}

async function upsertCategory(db: Database, c: { slug: string; name?: string }): Promise<string> {
  const slug = slugify(c.slug);
  const [row] = await db
    .insert(categories)
    .values({ slug, name: c.name ?? c.slug })
    .onConflictDoUpdate({ target: categories.slug, set: { slug: sql`excluded.slug` } })
    .returning({ id: categories.id });
  return row!.id;
}

/**
 * Bumped when what an occurrence means changes (v2: all_day, per-source occurrence links), so the
 * next run of every source writes every event again instead of taking the unchanged shortcut.
 */
export const INGEST_HASH_VERSION = 3;

/**
 * Event fields a second source must never blank out. A merged event (tix and Hvirfill for one concert)
 * keeps the text, picture, link, price and place one source gave when the other source has none.
 */
export const KEEP_WHEN_EMPTY = ["description", "imageUrl", "url", "priceMin", "priceMax", "venueId", "organizerId"] as const;

/** Drops the KEEP_WHEN_EMPTY fields that are empty in this update, so an existing value stays. */
export function withoutEmpty(values: Record<string, unknown>): Record<string, unknown> {
  const out = { ...values };
  for (const f of KEEP_WHEN_EMPTY) if (out[f] == null || out[f] === "") delete out[f];
  return out;
}

/** Column keys the admin can lock. Must match the keys used in upsertEvent's `values`. */
export const LOCKABLE_EVENT_FIELDS = ["title", "titleEn", "description", "imageUrl", "url", "status", "priceMin", "priceMax", "isFree", "popularity", "venueId", "organizerId", "categories", "kind", "ageMin", "accessible"] as const;
export type LockableEventField = (typeof LOCKABLE_EVENT_FIELDS)[number];

/**
 * Insert or update one event. Idempotent: the same (source, externalId) again updates
 * the same row; occurrences are upserted on (event_id, starts_at).
 * Uses neon-http (no interactive transactions), so the steps are a sequence of idempotent upserts.
 *
 * Fields listed in events.locked_fields (edited by an admin) are never written.
 * Every occurrence it sees gets last_seen_at = now(). Use an ingest run (see run.ts)
 * to cancel future occurrences a source stopped listing.
 */
export async function ingestEvent(input: IngestEvent, db: Database = getDb(), opts: UpsertOptions = {}): Promise<IngestResult> {
  const ref: SourceRef = { sourceName: input.source, kind: "event", externalId: input.externalId };
  const { raw, occurrences, categories: cats, venue, organizer, source: _s, externalId: _e, isSeed, film, match, ...fields } = input;
  const hash = contentHash({ v: INGEST_HASH_VERSION, fields, occurrences, cats, venue, organizer, raw, film, match });
  const venuesCreated: string[] = [];
  const venueOpts: UpsertOptions = { ...opts, flagNewVenues: isSeed ? false : (opts.flagNewVenues ?? true) };

  const existing = await findSource(db, ref);
  // A listed showing that an earlier run cancelled as stale (the source had dropped it, or a partial
  // crawl missed it) must come back, so the shortcut only applies when the payload asks for
  // exactly the cancelled showings it already has.
  const wantedCancelled = occurrences.filter((o) => o.status === "cancelled").length;
  const staleCancelled =
    existing?.eventId && existing.contentHash === hash
      ? await db
          .select({ n: sql<number>`count(*)::int` })
          .from(eventOccurrences)
          .where(and(eq(eventOccurrences.eventId, existing.eventId), eq(eventOccurrences.status, "cancelled"), sql`${eventOccurrences.startsAt} > now()`))
          .then((r) => (r[0]?.n ?? 0) > wantedCancelled)
      : false;
  if (existing?.eventId && existing.contentHash === hash && !staleCancelled) {
    // Same payload as last time, so this source's stored occurrences are exactly the ones listed.
    // Only this source's links are touched: another source of a merged event answers for its own.
    await touchSource(db, existing.id);
    const live = db
      .select({ id: eventOccurrences.id })
      .from(eventOccurrences)
      .where(and(eq(eventOccurrences.eventId, existing.eventId), ne(eventOccurrences.status, "cancelled")));
    const seen = await db
      .update(occurrenceSources)
      .set({ lastSeenAt: sql`now()` })
      .where(and(eq(occurrenceSources.sourceName, input.source), inArray(occurrenceSources.occurrenceId, live)))
      .returning({ id: occurrenceSources.occurrenceId });
    if (seen.length) {
      await db
        .update(eventOccurrences)
        .set({ lastSeenAt: sql`now()` })
        .where(inArray(eventOccurrences.id, seen.map((r) => r.id)));
    }
    if (input.festival) await linkFestival(db, existing.eventId, input.festival);
    return { eventId: existing.eventId, created: false, unchanged: true, occurrences: 0, venuesCreated, lockedSkipped: [] };
  }

  let venueId: string | null = null;
  if (venue) {
    const r = await upsertVenue(db, input.source, venue, venueOpts);
    venueId = r.id;
    if (r.created) venuesCreated.push(venue.name);
  }
  const organizerId = organizer ? await upsertOrganizer(db, input.source, organizer) : null;

  const values: Record<string, unknown> = {
    title: fields.title.trim(),
    description: fields.description ?? null,
    imageUrl: fields.imageUrl ?? null,
    url: fields.url ?? null,
    status: fields.status ?? "scheduled",
    priceMin: fields.priceMin ?? null,
    priceMax: fields.priceMax ?? null,
    isFree: fields.isFree ?? false,
    popularity: fields.popularity ?? 0,
    venueId,
    organizerId,
    isSeed: isSeed ?? false,
  };
  // Only written when the source has one; an event merged from an English listing keeps its title_en.
  if (fields.titleEn?.trim()) values.titleEn = fields.titleEn.trim();
  // Kind, age and access only when the source states them; classify.ts fills the rest from the showings.
  if (fields.kind) values.kind = fields.kind;
  else if (film) values.kind = "film";
  else if (match) values.kind = "match";
  if (fields.ageMin != null) values.ageMin = fields.ageMin;
  if (fields.accessible != null) values.accessible = fields.accessible;
  if (film) values.filmId = await upsertFilm(db, fields.title, film);
  delete values.festival;

  let eventId: string;
  const created = !existing?.eventId;
  const lockedSkipped: string[] = [];
  if (existing?.eventId) {
    eventId = existing.eventId;
    const [cur] = await db.select({ locked: events.lockedFields, title: events.title, titleEn: events.titleEn, imageUrl: events.imageUrl }).from(events).where(eq(events.id, eventId)).limit(1);
    if (opts.factsOnly) {
      delete values.description;
      if (cur?.imageUrl) delete values.imageUrl;
    }
    if (cur && cur.title !== values.title) {
      // A merged event hears from several sources. The Icelandic title wins over an English one
      // (which becomes title_en), and between titles in the same language the event's first
      // source keeps its wording, so titles don't flip with every run.
      const incoming = titleLanguage(String(values.title));
      const stored = titleLanguage(cur.title);
      if (incoming === "en" && stored === "is") {
        values.titleEn = values.title;
        delete values.title;
      } else if (incoming === "is" && stored === "en") {
        values.titleEn = cur.titleEn ?? cur.title;
      } else {
        const [first] = await db
          .select({ name: sources.sourceName })
          .from(sources)
          .where(and(eq(sources.eventId, eventId), eq(sources.kind, "event")))
          .orderBy(sources.firstSeenAt)
          .limit(1);
        if (first && first.name !== input.source) delete values.title;
      }
    }
    for (const f of cur?.locked ?? []) {
      if (f in values) {
        delete values[f];
        lockedSkipped.push(f);
      } else if (f === "categories") lockedSkipped.push(f);
    }
    await db.update(events).set(withoutEmpty(values)).where(eq(events.id, eventId));
  } else {
    // Slug gets a hash of (source, id) so two events with the same title don't collide.
    const slug = `${slugify(input.title) || "vidburdur"}-${shortHash(`${input.source}:${input.externalId}`)}`;
    const [row] = await db
      .insert(events)
      .values({ ...(values as typeof events.$inferInsert), slug })
      .onConflictDoUpdate({ target: events.slug, set: values })
      .returning({ id: events.id });
    eventId = row!.id;
  }

  for (const occ of occurrences) {
    let occVenueId: string | null = null;
    if (occ.venue) {
      const r = await upsertVenue(db, input.source, occ.venue, venueOpts);
      occVenueId = r.id;
      if (r.created) venuesCreated.push(occ.venue.name);
    }
    const occValues = {
      endsAt: occ.endsAt ?? null,
      allDay: occ.allDay === true,
      status: occ.status ?? "scheduled",
      venueId: occVenueId,
      priceMin: occ.priceMin ?? null,
      priceMax: occ.priceMax ?? null,
      ticketUrl: occ.ticketUrl ?? null,
      soldOut: occ.soldOut ?? false,
      onSaleAt: occ.onSaleAt ?? null,
      lastSeenAt: sql`now()`,
    };
    // Two sources can list the same showing: an empty field from one never blanks the other's value.
    const [row] = await db
      .insert(eventOccurrences)
      .values({ eventId, startsAt: occ.startsAt, ...occValues })
      .onConflictDoUpdate({
        target: [eventOccurrences.eventId, eventOccurrences.startsAt],
        set: {
          ...occValues,
          endsAt: sql`coalesce(excluded.ends_at, ${eventOccurrences.endsAt})`,
          venueId: sql`coalesce(excluded.venue_id, ${eventOccurrences.venueId})`,
          priceMin: sql`coalesce(excluded.price_min, ${eventOccurrences.priceMin})`,
          priceMax: sql`coalesce(excluded.price_max, ${eventOccurrences.priceMax})`,
          ticketUrl: sql`coalesce(excluded.ticket_url, ${eventOccurrences.ticketUrl})`,
          onSaleAt: sql`coalesce(excluded.on_sale_at, ${eventOccurrences.onSaleAt})`,
        },
      })
      .returning({ id: eventOccurrences.id });
    await db
      .insert(occurrenceSources)
      .values({ occurrenceId: row!.id, sourceName: input.source })
      .onConflictDoUpdate({ target: [occurrenceSources.occurrenceId, occurrenceSources.sourceName], set: { lastSeenAt: sql`now()` } });
  }

  if (cats?.length && !lockedSkipped.includes("categories")) {
    const categoryIds = [];
    for (const c of cats) categoryIds.push(await upsertCategory(db, c));
    await db
      .insert(eventCategories)
      .values(categoryIds.map((categoryId) => ({ eventId, categoryId })))
      .onConflictDoNothing();
  }

  await linkSource(db, ref, { eventId }, { url: input.url, hash, raw });
  if (input.festival) await linkFestival(db, eventId, input.festival);
  if (match) await upsertMatch(db, eventId, match);
  return { eventId, created, unchanged: false, occurrences: occurrences.length, venuesCreated, lockedSkipped };
}

/** Links an event to a festival by slug. A festival that does not exist (yet) is ignored. */
async function linkFestival(db: Database, eventId: string, festivalSlug: string): Promise<void> {
  await db.execute(sql`
    insert into festival_events (festival_id, event_id)
    select f.id, ${eventId} from festivals f where f.slug = ${festivalSlug}
    on conflict do nothing`);
}
