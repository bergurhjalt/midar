import {
  categories,
  eventCategories,
  eventOccurrences,
  events,
  getDb,
  organizers,
  sources,
  venues,
  type Database,
  type SourceKind,
} from "@midar/db";
import { and, eq, ne, sql } from "drizzle-orm";
import { contentHash, shortHash, slugify } from "./slug";
import type { IngestEvent, IngestOrganizer, IngestResult, IngestVenue } from "./types";

type SourceRef = { sourceName: string; kind: SourceKind; externalId: string };

async function findSource(db: Database, ref: SourceRef) {
  const [row] = await db
    .select()
    .from(sources)
    .where(
      and(
        eq(sources.sourceName, ref.sourceName),
        eq(sources.kind, ref.kind),
        eq(sources.externalId, ref.externalId),
      ),
    )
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
    .values({
      ...ref,
      ...target,
      url: extra.url,
      contentHash: extra.hash,
      raw: extra.raw ?? null,
    })
    .onConflictDoUpdate({
      target: [sources.sourceName, sources.kind, sources.externalId],
      set: {
        url: extra.url,
        contentHash: extra.hash,
        raw: extra.raw ?? null,
        lastSeenAt: sql`now()`,
      },
    });
}

/**
 * Venue: 1) look up by (source, external_id), 2) otherwise by name slug so the
 * same venue from two sources merges, 3) otherwise create.
 */
export async function upsertVenue(db: Database, sourceName: string, v: IngestVenue): Promise<string> {
  const ref = v.externalId ? { sourceName, kind: "venue" as const, externalId: v.externalId } : undefined;
  if (ref) {
    const existing = await findSource(db, ref);
    if (existing?.venueId) {
      await touchSource(db, existing.id);
      return existing.venueId;
    }
  }
  const { externalId: _externalId, ...fields } = v;
  const slug = slugify(v.name);
  const [row] = await db
    .insert(venues)
    .values({ ...fields, slug })
    // Never overwrite what another source filled in; only fill empty fields.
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
      },
    })
    .returning({ id: venues.id });
  const venueId = row!.id;
  if (ref) await linkSource(db, ref, { venueId });
  return venueId;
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
  const slug = slugify(o.name);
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
 * Insert or update one event. Idempotent: the same (source, externalId) again updates
 * the same row; occurrences are upserted on (event_id, starts_at).
 * Uses neon-http (no interactive transactions), so the steps are a sequence of idempotent upserts.
 *
 * Every occurrence it sees gets last_seen_at = now(). Use an ingest run (see run.ts)
 * to cancel future occurrences a source stopped listing.
 */
export async function ingestEvent(input: IngestEvent, db: Database = getDb()): Promise<IngestResult> {
  const ref: SourceRef = { sourceName: input.source, kind: "event", externalId: input.externalId };
  const { raw, occurrences, categories: cats, venue, organizer, source: _s, externalId: _e, ...fields } = input;
  const hash = contentHash({ fields, occurrences, cats, venue, organizer, raw });

  const existing = await findSource(db, ref);
  if (existing?.eventId && existing.contentHash === hash) {
    // Same payload as last time, so the stored occurrences are exactly the ones listed.
    await touchSource(db, existing.id);
    await db
      .update(eventOccurrences)
      .set({ lastSeenAt: sql`now()` })
      .where(and(eq(eventOccurrences.eventId, existing.eventId), ne(eventOccurrences.status, "cancelled")));
    return { eventId: existing.eventId, created: false, unchanged: true, occurrences: 0 };
  }

  const venueId = venue ? await upsertVenue(db, input.source, venue) : null;
  const organizerId = organizer ? await upsertOrganizer(db, input.source, organizer) : null;

  const values = {
    title: fields.title,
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
  };

  let eventId: string;
  const created = !existing?.eventId;
  if (existing?.eventId) {
    eventId = existing.eventId;
    await db.update(events).set(values).where(eq(events.id, eventId));
  } else {
    // Slug gets a hash of (source, id) so two events with the same title don't collide.
    const slug = `${slugify(input.title)}-${shortHash(`${input.source}:${input.externalId}`)}`;
    const [row] = await db
      .insert(events)
      .values({ ...values, slug })
      .onConflictDoUpdate({ target: events.slug, set: values })
      .returning({ id: events.id });
    eventId = row!.id;
  }

  for (const occ of occurrences) {
    const occVenueId = occ.venue ? await upsertVenue(db, input.source, occ.venue) : null;
    const occValues = {
      endsAt: occ.endsAt ?? null,
      status: occ.status ?? "scheduled",
      venueId: occVenueId,
      priceMin: occ.priceMin ?? null,
      priceMax: occ.priceMax ?? null,
      ticketUrl: occ.ticketUrl ?? null,
      soldOut: occ.soldOut ?? false,
      onSaleAt: occ.onSaleAt ?? null,
      lastSeenAt: sql`now()`,
    };
    await db
      .insert(eventOccurrences)
      .values({ eventId, startsAt: occ.startsAt, ...occValues })
      .onConflictDoUpdate({
        target: [eventOccurrences.eventId, eventOccurrences.startsAt],
        set: occValues,
      });
  }

  if (cats?.length) {
    const categoryIds = [];
    for (const c of cats) categoryIds.push(await upsertCategory(db, c));
    await db
      .insert(eventCategories)
      .values(categoryIds.map((categoryId) => ({ eventId, categoryId })))
      .onConflictDoNothing();
  }

  await linkSource(db, ref, { eventId }, { url: input.url, hash, raw });
  return { eventId, created, unchanged: false, occurrences: occurrences.length };
}
