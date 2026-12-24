import "server-only";
import { getDb } from "@midar/db";
import { unstable_cache } from "next/cache";
import { sql } from "drizzle-orm";
import { filmSlug } from "@/lib/legacy-redirect";
import { markSharedPictures } from "@/lib/images";
import {
  dayInWindow,
  exhibitionClosesSoon,
  isFilmLastWeek,
  isFinalShowing,
  lastChanceTypeOf,
  lastChanceWindow,
  selectLastChance,
  sourceStatesAlmostSoldOut,
  type LastChanceReasonKind,
  type LastChanceType,
} from "@/lib/last-chance";
import { hideSeedEvents } from "@/lib/seed";
import { isoDay } from "@/lib/time";
import { getEventsByIds, type EventSummary } from "@/server/data/events";

export type LastChanceItem = {
  key: string;
  type: LastChanceType;
  reason: LastChanceReasonKind;
  endDay: string;
  importance: number;
  soldOut: boolean;
  href: string;
  slug: string;
  event: EventSummary;
};

type OccRow = {
  id: string;
  slug: string;
  title: string;
  title_en: string | null;
  kind: string;
  status: string;
  range_end: string | null;
  importance: number;
  description: string | null;
  region: string | null;
  upcoming: number;
  last_start: string | null;
  later: boolean;
  all_sold_out: boolean;
  film_id: string | null;
  film_key: string | null;
  venue_id: string | null;
};

type HorizonRow = { venue_id: string; horizon: string | null };

const BUCKET_MS = 300_000;

function dayOf(value: string | Date | null): string | null {
  if (!value) return null;
  if (value instanceof Date) return isoDay(value);
  return value.slice(0, 10);
}

function asDate(value: Date | string | null): Date | null {
  if (value == null) return null;
  return value instanceof Date ? value : new Date(value);
}

function reviveEvent(event: EventSummary): EventSummary {
  return {
    ...event,
    nextStart: asDate(event.nextStart)!,
    starts: event.starts.map((start) => asDate(start)!),
    onSaleAt: asDate(event.onSaleAt),
    latestOnSaleAt: asDate(event.latestOnSaleAt),
  };
}

function reviveItems(items: LastChanceItem[]): LastChanceItem[] {
  return items.map((item) => ({ ...item, event: reviveEvent(item.event) }));
}

async function loadLastChance(nowIso: string, regionSlug: string | null): Promise<LastChanceItem[]> {
  const now = new Date(nowIso);
  const window = lastChanceWindow(now);
  const db = getDb();
  const seed = hideSeedEvents() ? sql`and not e.is_seed` : sql``;
  const region = regionSlug ? sql`and v.region = ${regionSlug}` : sql``;

  const rows = await db.execute<OccRow>(sql`
    select e.id, e.slug, e.title, e.title_en, e.kind, e.status, e.range_end::text as range_end, e.importance, e.description,
      v.region, v.id as venue_id, f.id as film_id, f.key as film_key,
      count(o.id) filter (where o.status <> 'cancelled' and o.starts_at >= ${now})::int as upcoming,
      max(o.starts_at) filter (where o.status <> 'cancelled' and o.starts_at >= ${now})::text as last_start,
      coalesce(bool_or(o.status <> 'cancelled' and o.starts_at >= ${now} and (o.starts_at at time zone 'Atlantic/Reykjavik')::date > ${window.lastDay}::date), false) as later,
      coalesce(bool_and(o.sold_out or o.status = 'sold_out') filter (where o.status <> 'cancelled' and o.starts_at >= ${now}), false) as all_sold_out
    from events e
    left join venues v on v.id = e.venue_id
    left join films f on f.id = e.film_id
    left join event_occurrences o on o.event_id = e.id
    where e.status <> 'cancelled' ${seed} ${region}
      and (
        e.kind = 'film'
        or (e.kind in ('exhibition', 'programme') and e.range_end between ${window.today}::date and ${window.lastDay}::date)
        or (
          e.kind <> 'film'
          and exists (
            select 1 from event_occurrences ox
            where ox.event_id = e.id and ox.status <> 'cancelled' and ox.starts_at >= ${now}
          )
          and not exists (
            select 1 from event_occurrences oy
            where oy.event_id = e.id and oy.status <> 'cancelled' and oy.starts_at >= ${now}
              and (oy.starts_at at time zone 'Atlantic/Reykjavik')::date > ${window.lastDay}::date
          )
        )
        or (
          e.kind <> 'film'
          and (
            e.title ~* 'fáir miðar eftir|almost sold out|næstum uppselt|few tickets left'
            or coalesce(e.title_en, '') ~* 'fáir miðar eftir|almost sold out|næstum uppselt|few tickets left'
            or coalesce(e.description, '') ~* 'fáir miðar eftir|almost sold out|næstum uppselt|few tickets left'
          )
        )
      )
    group by e.id, v.region, v.id, f.id, f.key
  `);

  const horizons = await db.execute<HorizonRow>(sql`
    select e.venue_id, max((o.starts_at at time zone 'Atlantic/Reykjavik')::date)::text as horizon
    from events e
    join event_occurrences o on o.event_id = e.id and o.status <> 'cancelled' and o.starts_at >= ${now}
    where e.kind = 'film' and e.status <> 'cancelled' and e.venue_id is not null ${seed}
    group by e.venue_id
  `);
  const horizonByVenue = new Map(horizons.rows.map((row) => [row.venue_id, row.horizon]));

  type FilmAgg = {
    key: string;
    title: string;
    importance: number;
    latest: string | null;
    venueIds: Set<string>;
    eventIds: string[];
    soldOut: boolean;
    slug: string;
  };
  const films = new Map<string, FilmAgg>();
  const eventIds = new Set<string>();
  const pending: Array<Omit<LastChanceItem, "event" | "href"> & { eventId: string; filmKey?: string; filmEventIds?: string[] }> = [];

  for (const row of rows.rows) {
    const lastDay = dayOf(row.last_start);
    if (row.kind === "film" && row.film_key) {
      const film = films.get(row.film_key) ?? {
        key: row.film_key,
        title: row.title,
        importance: row.importance,
        latest: null,
        venueIds: new Set<string>(),
        eventIds: [],
        soldOut: true,
        slug: filmSlug(row.film_key),
      };
      film.importance = Math.max(film.importance, row.importance);
      film.eventIds.push(row.id);
      if (row.venue_id) film.venueIds.add(row.venue_id);
      if (lastDay && (!film.latest || lastDay > film.latest)) film.latest = lastDay;
      if (!row.all_sold_out && row.upcoming > 0) film.soldOut = false;
      films.set(row.film_key, film);
      continue;
    }

    const soldOut = row.all_sold_out && row.upcoming > 0;
    if (soldOut) continue;

    if (exhibitionClosesSoon({ kind: row.kind, rangeEnd: row.range_end, window })) {
      pending.push({
        key: `event:${row.id}`,
        type: "syningar",
        reason: "closes",
        endDay: row.range_end!,
        importance: row.importance,
        soldOut: false,
        slug: row.slug,
        eventId: row.id,
      });
      eventIds.add(row.id);
      continue;
    }

    if (
      isFinalShowing({
        kind: row.kind,
        cancelled: row.status === "cancelled",
        upcomingCount: row.upcoming,
        lastUpcomingDay: lastDay,
        laterThanWindow: row.later,
        title: row.title,
        titleEn: row.title_en,
        window,
      })
    ) {
      pending.push({
        key: `event:${row.id}`,
        type: lastChanceTypeOf(row.kind),
        reason: "final",
        endDay: lastDay!,
        importance: row.importance,
        soldOut: false,
        slug: row.slug,
        eventId: row.id,
      });
      eventIds.add(row.id);
      continue;
    }

    const almostDay = row.range_end && dayInWindow(row.range_end, window) ? row.range_end : lastDay;
    if (
      almostDay &&
      dayInWindow(almostDay, window) &&
      (sourceStatesAlmostSoldOut(row.title) || sourceStatesAlmostSoldOut(row.title_en) || sourceStatesAlmostSoldOut(row.description))
    ) {
      pending.push({
        key: `event:${row.id}`,
        type: lastChanceTypeOf(row.kind),
        reason: "almost",
        endDay: almostDay,
        importance: row.importance,
        soldOut: false,
        slug: row.slug,
        eventId: row.id,
      });
      eventIds.add(row.id);
    }
  }

  for (const film of films.values()) {
    if (film.soldOut || !film.latest) continue;
    let horizon: string | null = null;
    let missing = film.venueIds.size === 0;
    for (const venueId of film.venueIds) {
      const day = horizonByVenue.get(venueId) ?? null;
      if (!day) {
        missing = true;
        break;
      }
      if (!horizon || day < horizon) horizon = day;
    }
    if (missing) continue;
    if (!isFilmLastWeek({ latestShowingDay: film.latest, cinemaHorizonDay: horizon, window })) continue;
    const eventId = film.eventIds[0];
    if (!eventId) continue;
    for (const id of film.eventIds) eventIds.add(id);
    pending.push({
      key: `film:${film.key}`,
      type: "bio",
      reason: "film",
      endDay: film.latest,
      importance: film.importance,
      soldOut: false,
      slug: film.slug,
      eventId,
      filmKey: film.key,
      filmEventIds: film.eventIds,
    });
  }

  const loaded = await getEventsByIds([...eventIds], now);
  const events = markSharedPictures(loaded, (event) => event.filmId ?? event.id);
  const byId = new Map(events.map((event) => [event.id, event]));
  const items: LastChanceItem[] = [];
  for (const row of pending) {
    const pictured = row.filmEventIds?.map((id) => byId.get(id)).find((event) => event?.picture && !event.picture.fromVenue);
    const event = pictured ?? byId.get(row.eventId);
    if (!event) continue;
    const href = row.filmKey ? `/bio/${filmSlug(row.filmKey)}` : `/vidburdir/${event.slug}`;
    items.push({ ...row, event, href, slug: row.filmKey ? filmSlug(row.filmKey) : event.slug });
  }
  return selectLastChance(items);
}

const cachedLastChance = unstable_cache(loadLastChance, ["last-chance-v1"], { revalidate: 300 });

/**
 * Last chance listings from stored facts. Area is a region slug; omitted means all of Iceland.
 * A frozen clock (`?nu=`) skips the cache so a test time stays exact.
 */
export async function listLastChance(opts: { now?: Date; region?: string | null; frozenClock?: boolean } = {}): Promise<LastChanceItem[]> {
  const now = opts.now ?? new Date();
  const region = opts.region ?? null;
  if (opts.frozenClock) return loadLastChance(now.toISOString(), region);
  const bucket = new Date(Math.floor(now.getTime() / BUCKET_MS) * BUCKET_MS).toISOString();
  return reviveItems(await cachedLastChance(bucket, region));
}
