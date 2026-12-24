import "server-only";
import { getDb } from "@midar/db";
import { sql } from "drizzle-orm";
import { filmSlug } from "@/lib/legacy-redirect";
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
};

type HorizonRow = { venue_id: string; horizon: string | null };

function dayOf(value: string | Date | null): string | null {
  if (!value) return null;
  if (value instanceof Date) return isoDay(value);
  return value.slice(0, 10);
}

/**
 * Last chance listings from stored facts. Area is a region slug; omitted means all of Iceland.
 */
export async function listLastChance(opts: { now?: Date; region?: string | null } = {}): Promise<LastChanceItem[]> {
  const now = opts.now ?? new Date();
  const window = lastChanceWindow(now);
  const db = getDb();
  const seed = hideSeedEvents() ? sql`and not e.is_seed` : sql``;
  const region = opts.region ? sql`and v.region = ${opts.region}` : sql``;

  const rows = await db.execute<OccRow>(sql`
    select e.id, e.slug, e.title, e.title_en, e.kind, e.status, e.range_end::text as range_end, e.importance, e.description,
      v.region, f.id as film_id, f.key as film_key,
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
        or exists (
          select 1 from event_occurrences ox
          where ox.event_id = e.id and ox.status <> 'cancelled' and ox.starts_at >= ${now}
        )
      )
    group by e.id, v.region, f.id, f.key
  `);

  const horizons = await db.execute<HorizonRow>(sql`
    select e.venue_id, max(o.starts_at)::date::text as horizon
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
  const pending: Array<Omit<LastChanceItem, "event" | "href"> & { eventId: string; filmKey?: string }> = [];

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

  // Cinema venue ids for each film, from the same event rows.
  const venueRows = await db.execute<{ film_key: string; venue_id: string }>(sql`
    select f.key as film_key, e.venue_id
    from events e
    join films f on f.id = e.film_id
    left join venues v on v.id = e.venue_id
    where e.kind = 'film' and e.status <> 'cancelled' and e.venue_id is not null ${seed} ${region}
  `);
  for (const row of venueRows.rows) {
    films.get(row.film_key)?.venueIds.add(row.venue_id);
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
    });
    eventIds.add(eventId);
  }

  const events = await getEventsByIds([...eventIds], now);
  const byId = new Map(events.map((event) => [event.id, event]));
  const items: LastChanceItem[] = [];
  for (const row of pending) {
    const event = byId.get(row.eventId);
    if (!event) continue;
    const href = row.filmKey ? `/bio/${filmSlug(row.filmKey)}` : `/vidburdir/${event.slug}`;
    items.push({ ...row, event, href, slug: row.filmKey ? filmSlug(row.filmKey) : event.slug });
  }
  return selectLastChance(items);
}
