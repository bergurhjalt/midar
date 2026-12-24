import "server-only";
import { safeLinkHref } from "@/lib/safe-url";
import { getDb } from "@midar/db";
import { sql } from "drizzle-orm";
import { pictureFrom, type Picture } from "@/lib/images";
import { addDays, startOfDay } from "@/lib/time";

/**
 * /ithrottir: fixtures and results by sport and competition. Matches are events of kind match with
 * a `matches` row; results are matches in the past with a score.
 */
export type MatchRow = {
  eventId: string;
  slug: string;
  title: string;
  sport: string;
  competition: string | null;
  competitionKey: string | null;
  startsAt: Date;
  /** The source gave a date and no clock time. */
  allDay: boolean;
  venueName: string | null;
  venueSlug: string | null;
  city: string | null;
  ticketUrl: string | null;
  home: { name: string; slug: string; crest: Picture | null };
  away: { name: string; slug: string; crest: Picture | null };
  homeScore: number | null;
  awayScore: number | null;
  result: string;
  national: boolean;
  importance: number;
};

type Row = {
  event_id: string;
  slug: string;
  title: string;
  sport: string;
  competition: string | null;
  competition_key: string | null;
  starts_at: string;
  all_day: boolean;
  venue_name: string | null;
  venue_slug: string | null;
  city: string | null;
  ticket_url: string | null;
  home_name: string;
  home_slug: string;
  home_crest: Record<string, unknown> | null;
  away_name: string;
  away_slug: string;
  away_crest: Record<string, unknown> | null;
  home_score: number | null;
  away_score: number | null;
  result: string;
  national: boolean;
  importance: number;
};

const crest = (alias: string) => sql.raw(`(select jsonb_build_object('variants', i.variants, 'width', i.width, 'height', i.height, 'dominant', i.dominant) from images i where i.id = ${alias}.crest_image_id and i.status = 'ok')`);

function shape(r: Row): MatchRow {
  return {
    eventId: r.event_id,
    slug: r.slug,
    title: r.title,
    sport: r.sport,
    competition: r.competition,
    competitionKey: r.competition_key,
    startsAt: new Date(r.starts_at),
    allDay: r.all_day === true,
    venueName: r.venue_name,
    venueSlug: r.venue_slug,
    city: r.city,
    ticketUrl: safeLinkHref(r.ticket_url),
    home: { name: r.home_name, slug: r.home_slug, crest: pictureFrom(r.home_crest as never) },
    away: { name: r.away_name, slug: r.away_slug, crest: pictureFrom(r.away_crest as never) },
    homeScore: r.home_score,
    awayScore: r.away_score,
    result: r.result,
    national: r.national,
    importance: r.importance,
  };
}

export type MatchFilters = { sport?: string; competition?: string; team?: string };

const select = sql`
  select e.id as event_id, e.slug, e.title, m.sport, m.competition, m.competition_key, o.starts_at::text as starts_at, o.all_day,
    case when v.is_placeholder then v.address else v.name end as venue_name, case when v.is_placeholder then null else v.slug end as venue_slug, v.city,
    o.ticket_url, h.name as home_name, h.slug as home_slug, ${crest("h")} as home_crest, a.name as away_name, a.slug as away_slug, ${crest("a")} as away_crest,
    m.home_score, m.away_score, m.result, m.national, e.importance
  from matches m
  join events e on e.id = m.event_id and e.status <> 'cancelled'
  join event_occurrences o on o.event_id = e.id and o.status <> 'cancelled'
  left join venues v on v.id = coalesce(o.venue_id, e.venue_id)
  left join teams h on h.id = m.home_team_id
  left join teams a on a.id = m.away_team_id`;

function where(f: MatchFilters) {
  return sql`${f.sport ? sql`and m.sport = ${f.sport}` : sql``} ${f.competition ? sql`and m.competition_key = ${f.competition}` : sql``} ${f.team ? sql`and (h.slug = ${f.team} or a.slug = ${f.team})` : sql``}`;
}

/** Upcoming fixtures, soonest first. */
export async function listFixtures(f: MatchFilters = {}, days = 30, now = new Date()): Promise<MatchRow[]> {
  const r = await getDb().execute<Row>(sql`${select} where o.starts_at >= ${now} and o.starts_at < ${addDays(startOfDay(now), days)} ${where(f)} order by o.starts_at, e.importance desc limit 400`);
  return r.rows.map(shape);
}

/** Played matches from the last `days` days, latest first. Only ones with a score count as results. */
export async function listResults(f: MatchFilters = {}, days = 14, now = new Date()): Promise<MatchRow[]> {
  const r = await getDb().execute<Row>(sql`${select} where o.starts_at < ${now} and o.starts_at >= ${addDays(startOfDay(now), -days)} and m.home_score is not null ${where(f)} order by o.starts_at desc limit 200`);
  return r.rows.map(shape);
}

export type CompetitionSummary = { sport: string; key: string; name: string; upcoming: number; national: boolean };

/** Competitions with a fixture in the next 60 days or a result in the last 14, for the league filter. */
export async function listCompetitions(now = new Date()): Promise<CompetitionSummary[]> {
  const r = await getDb().execute<CompetitionSummary>(sql`
    select m.sport, m.competition_key as key, min(m.competition) as name, count(*) filter (where o.starts_at >= ${now})::int as upcoming, bool_or(m.national) as national
    from matches m join events e on e.id = m.event_id and e.status <> 'cancelled'
    join event_occurrences o on o.event_id = e.id and o.status <> 'cancelled' and o.starts_at between ${addDays(startOfDay(now), -14)} and ${addDays(startOfDay(now), 60)}
    where m.competition_key is not null
    group by m.sport, m.competition_key order by m.sport, upcoming desc, name`);
  return r.rows;
}

/** Sports that have anything to show. */
export async function listSports(now = new Date()): Promise<{ sport: string; upcoming: number; results: number }[]> {
  const r = await getDb().execute<{ sport: string; upcoming: number; results: number }>(sql`
    select m.sport, count(*) filter (where o.starts_at >= ${now})::int as upcoming, count(*) filter (where o.starts_at < ${now} and m.home_score is not null)::int as results
    from matches m join events e on e.id = m.event_id and e.status <> 'cancelled'
    join event_occurrences o on o.event_id = e.id and o.status <> 'cancelled' and o.starts_at between ${addDays(startOfDay(now), -14)} and ${addDays(startOfDay(now), 60)}
    group by m.sport order by upcoming desc`);
  return r.rows;
}
