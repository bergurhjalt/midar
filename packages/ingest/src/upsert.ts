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
import { and, eq, sql } from "drizzle-orm";
import { contentHash, shortHash, slugify } from "./slug";
import type { IngestEvent, IngestOrganizer, IngestResult, IngestVenue } from "./types";

type SourceRef = { source: string; kind: SourceKind; externalId: string };

async function findSource(db: Database, ref: SourceRef) {
  const [row] = await db
    .select()
    .from(sources)
    .where(
      and(eq(sources.source, ref.source), eq(sources.kind, ref.kind), eq(sources.externalId, ref.externalId)),
    )
    .limit(1);
  return row;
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
      target: [sources.source, sources.kind, sources.externalId],
      set: {
        url: extra.url,
        contentHash: extra.hash,
        raw: extra.raw ?? null,
        lastSeenAt: sql`now()`,
      },
    });
}

/**
 * Staður: 1) fletta upp eftir (heimild, external_id), 2) annars eftir slug nafns
 * (svo sami staður frá tveimur heimildum sameinist), 3) annars búa til.
 */
export async function upsertVenue(db: Database, source: string, v: IngestVenue): Promise<string> {
  const ref = v.externalId ? { source, kind: "venue" as const, externalId: v.externalId } : undefined;
  if (ref) {
    const existing = await findSource(db, ref);
    if (existing?.venueId) {
      await db.update(sources).set({ lastSeenAt: sql`now()` }).where(eq(sources.id, existing.id));
      return existing.venueId;
    }
  }
  const slug = slugify(v.name);
  const [row] = await db
    .insert(venues)
    .values({ ...v, slug })
    // Ekki skrifa yfir gögn sem önnur heimild setti; bara fylla upp í tóma reiti.
    .onConflictDoUpdate({
      target: venues.slug,
      set: {
        address: sql`coalesce(${venues.address}, excluded.address)`,
        postalCode: sql`coalesce(${venues.postalCode}, excluded.postal_code)`,
        city: sql`coalesce(${venues.city}, excluded.city)`,
        lat: sql`coalesce(${venues.lat}, excluded.lat)`,
        lng: sql`coalesce(${venues.lng}, excluded.lng)`,
        url: sql`coalesce(${venues.url}, excluded.url)`,
      },
    })
    .returning({ id: venues.id });
  const venueId = row!.id;
  if (ref) await linkSource(db, ref, { venueId });
  return venueId;
}

export async function upsertOrganizer(db: Database, source: string, o: IngestOrganizer): Promise<string> {
  const ref = o.externalId ? { source, kind: "organizer" as const, externalId: o.externalId } : undefined;
  if (ref) {
    const existing = await findSource(db, ref);
    if (existing?.organizerId) {
      await db.update(sources).set({ lastSeenAt: sql`now()` }).where(eq(sources.id, existing.id));
      return existing.organizerId;
    }
  }
  const slug = slugify(o.name);
  const [row] = await db
    .insert(organizers)
    .values({ ...o, slug })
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
 * Setur inn eða uppfærir einn viðburð. Idempotent: sama (source, externalId)
 * keyrt aftur uppfærir sömu röð; sýningar eru upsert-aðar á (event_id, starts_at).
 * Notar neon-http (engar gagnvirkar færslur), svo skrefin eru röð af idempotent upsert-um.
 */
export async function ingestEvent(input: IngestEvent, db: Database = getDb()): Promise<IngestResult> {
  const ref: SourceRef = { source: input.source, kind: "event", externalId: input.externalId };
  const { raw, occurrences, categories: cats, venue, organizer, source: _s, externalId: _e, ...fields } = input;
  const hash = contentHash({ fields, occurrences, cats, venue, organizer, raw });

  const existing = await findSource(db, ref);
  if (existing?.eventId && existing.contentHash === hash) {
    await db.update(sources).set({ lastSeenAt: sql`now()` }).where(eq(sources.id, existing.id));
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
    venueId,
    organizerId,
  };

  let eventId: string;
  const created = !existing?.eventId;
  if (existing?.eventId) {
    eventId = existing.eventId;
    await db.update(events).set(values).where(eq(events.id, eventId));
  } else {
    // Slug fær hash af (heimild, id) svo tveir viðburðir með sama titil rekist ekki á.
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
    await db
      .insert(eventOccurrences)
      .values({
        eventId,
        startsAt: occ.startsAt,
        endsAt: occ.endsAt ?? null,
        status: occ.status ?? "scheduled",
        venueId: occVenueId,
      })
      .onConflictDoUpdate({
        target: [eventOccurrences.eventId, eventOccurrences.startsAt],
        set: { endsAt: occ.endsAt ?? null, status: occ.status ?? "scheduled", venueId: occVenueId },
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
