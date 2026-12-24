import "server-only";
import { safeLinkHref } from "@/lib/safe-url";
import { festivals, getDb, type Festival } from "@midar/db";
import { asc, eq, getTableColumns, sql } from "drizzle-orm";
import { pictureFrom, type Picture } from "@/lib/images";
import { hideSeedEvents } from "@/lib/seed";
import { startTimeUnconfirmed } from "@/lib/time";

export type FestivalSummary = Festival & { eventCount: number; picture: Picture | null };

const heroPicture = sql<Record<string, unknown> | null>`(select jsonb_build_object('variants', i.variants, 'width', i.width, 'height', i.height, 'dominant', i.dominant, 'sourceUrl', i.source_url, 'origin', i.origin, 'credit', i.credit, 'creditUrl', i.credit_url) from images i where i.source_url = ${festivals.heroImageUrl} and i.status = 'ok')`;

/** Current and upcoming festivals (and those that ended in the last 30 days). */
export async function listFestivals(): Promise<FestivalSummary[]> {
  const rows = await getDb()
    .select({ ...getTableColumns(festivals), eventCount: sql<number>`(select count(*)::int from festival_events fe where fe.festival_id = ${festivals.id})`, picture: heroPicture })
    .from(festivals)
    .where(sql`${festivals.endsOn} >= current_date - 30`)
    .orderBy(asc(festivals.startsOn));
  return rows.map((r) => ({ ...r, picture: pictureFrom(r.picture as never) }));
}

export type ScheduleSlot = {
  occurrenceId: string;
  startsAt: Date;
  endsAt: Date | null;
  /** A date with no clock time. */
  allDay: boolean;
  eventId: string;
  slug: string;
  title: string;
  titleEn: string | null;
  imageUrl: string | null;
  venueName: string;
  venueSlug: string | null;
  offVenue: boolean;
  soldOut: boolean;
  ticketUrl: string | null;
  priceMin: number | null;
  priceMax: number | null;
  isFree: boolean;
};

/**
 * A festival with its schedule: every showing of a linked event between the day before it opens
 * and the day after it closes. The festival's own pass listing (same title as the festival) is
 * returned separately as `pass` so it is a ticket button, not a three-day row in the schedule.
 */
export async function getFestival(slug: string) {
  const db = getDb();
  const [row] = await db.select({ ...getTableColumns(festivals), picture: heroPicture }).from(festivals).where(eq(festivals.slug, slug)).limit(1);
  if (!row) return null;
  const f = { ...row, url: safeLinkHref(row.url), picture: pictureFrom(row.picture as never) };
  const seed = hideSeedEvents() ? sql`and not e.is_seed` : sql``;
  const r = await db.execute<{
    occurrence_id: string;
    starts_at: string;
    ends_at: string | null;
    all_day: boolean;
    event_id: string;
    slug: string;
    title: string;
    title_en: string | null;
    image_url: string | null;
    venue_name: string | null;
    venue_slug: string | null;
    placeholder: boolean | null;
    off_venue: boolean;
    sold_out: boolean;
    ticket_url: string | null;
    price_min: number | null;
    price_max: number | null;
    is_free: boolean;
  }>(sql`
    select o.id as occurrence_id, o.starts_at::text, o.ends_at::text, o.all_day, e.id as event_id, e.slug, e.title, e.title_en, e.image_url,
      case when v.is_placeholder then coalesce(v.address, v.city) else v.name end as venue_name,
      case when v.is_placeholder then null else v.slug end as venue_slug, v.is_placeholder as placeholder,
      fe.off_venue, o.sold_out, o.ticket_url, coalesce(o.price_min, e.price_min) as price_min, coalesce(o.price_max, e.price_max) as price_max, e.is_free
    from festival_events fe
    join events e on e.id = fe.event_id and e.status <> 'cancelled' ${seed}
    join event_occurrences o on o.event_id = e.id and o.status <> 'cancelled'
      and o.starts_at >= ${f.startsOn}::date - interval '1 day' and o.starts_at < ${f.endsOn}::date + interval '2 days'
    left join venues v on v.id = coalesce(o.venue_id, e.venue_id)
    where fe.festival_id = ${f.id}
    order by o.starts_at, v.name`);
  const norm = (s: string) => s.trim().toLowerCase();
  const slots: ScheduleSlot[] = [];
  let pass: ScheduleSlot | null = null;
  for (const x of r.rows) {
    const slot: ScheduleSlot = {
      occurrenceId: x.occurrence_id,
      startsAt: new Date(x.starts_at),
      endsAt: x.ends_at ? new Date(x.ends_at) : null,
      allDay: startTimeUnconfirmed(new Date(x.starts_at), x.all_day === true, x.ends_at ? new Date(x.ends_at) : null),
      eventId: x.event_id,
      slug: x.slug,
      title: x.title,
      titleEn: x.title_en,
      imageUrl: x.image_url,
      venueName: x.venue_name ?? "",
      venueSlug: x.venue_slug,
      offVenue: x.off_venue,
      soldOut: x.sold_out,
      ticketUrl: safeLinkHref(x.ticket_url),
      priceMin: x.price_min,
      priceMax: x.price_max,
      isFree: x.is_free,
    };
    if (norm(x.title) === norm(f.name)) pass ??= slot;
    else slots.push(slot);
  }
  return { festival: f, slots, pass };
}

/** Schedule grouped by Icelandic day, then venue (venues in order of their first showing). */
export function scheduleByDay(slots: ScheduleSlot[]) {
  const days = new Map<string, Map<string, ScheduleSlot[]>>();
  for (const s of slots) {
    const day = s.startsAt.toISOString().slice(0, 10);
    const venues = days.get(day) ?? new Map<string, ScheduleSlot[]>();
    const key = s.venueName || "—";
    venues.set(key, [...(venues.get(key) ?? []), s]);
    days.set(day, venues);
  }
  return [...days].map(([day, venues]) => ({ day, venues: [...venues].map(([name, items]) => ({ name, slug: items[0]?.venueSlug ?? null, offVenue: items.every((i) => i.offVenue), items })) }));
}

export async function listFestivalSlugs() {
  return getDb().select({ slug: festivals.slug, updatedAt: festivals.updatedAt }).from(festivals).orderBy(asc(festivals.startsOn));
}
