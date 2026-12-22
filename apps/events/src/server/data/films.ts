import "server-only";
import { safeLinkHref } from "@/lib/safe-url";
import { getDb } from "@midar/db";
import { sql } from "drizzle-orm";
import { committedImage } from "@/lib/image-manifest";
import { filmSlug } from "@/lib/legacy-redirect";
import { languageCut, mergeCuts, workKey, type LanguageCut } from "@/lib/group-listings";
import { borrowVariantPosters } from "@/lib/film-format";
import { pictureFrom, type Picture } from "@/lib/images";
import { hideSeedEvents } from "@/lib/seed";
import { addDays, parseDay, startOfDay } from "@/lib/time";

/**
 * /bio: every film showing in Iceland. A film is one `films` row; each cinema's listing is an
 * event of kind film pointing at it, with the showtimes as occurrences. For a day we return the
 * films with a showing that day and, per cinema, the times and booking links.
 */
export type Showtime = { startsAt: Date; ticketUrl: string | null; soldOut: boolean; eventSlug: string; eventId: string };
export type CinemaTimes = { venueId: string; venueName: string; venueSlug: string | null; city: string | null; eventSlug: string; times: Showtime[] };
export type FilmCard = {
  id: string;
  key: string;
  title: string;
  originalTitle: string | null;
  runtimeMinutes: number | null;
  ageRating: string | null;
  genres: string[];
  dubbed: boolean;
  subtitles: string | null;
  poster: Picture | null;
  /** Screening format from the title ("Infinity Vision", "IMAX", "3D"), shown as a badge. */
  format?: string | null;
  /** Language cuts shown together on this card ("is" = Icelandic dub). */
  cuts: LanguageCut[];
  /** Other film keys that are the same title in another language cut. */
  aliases: string[];
  /** First event slug, for the link. */
  eventSlug: string;
  importance: number;
  cinemas: CinemaTimes[];
  /** Total showings in the window. */
  showings: number;
};

type Row = {
  film_id: string;
  key: string;
  title: string;
  original_title: string | null;
  runtime_minutes: number | null;
  age_rating: string | null;
  genres: string[];
  dubbed: boolean;
  subtitles: string | null;
  poster: Record<string, unknown> | null;
  image_url: string | null;
  importance: number;
  venue_id: string;
  venue_name: string;
  venue_slug: string | null;
  city: string | null;
  event_slug: string;
  event_id: string;
  starts_at: string;
  ticket_url: string | null;
  sold_out: boolean;
};

export type FilmFilters = { day?: string; cinema?: string; dubbed?: boolean; ageMax?: number; subtitles?: string; days?: number };

/** Films with a showing on `day` (default: the next 14 days), grouped per film and cinema. */
export async function listFilms(f: FilmFilters = {}, now = new Date()): Promise<FilmCard[]> {
  const db = getDb();
  const from = f.day ? parseDay(f.day) : startOfDay(now);
  const to = f.day ? new Date(addDays(parseDay(f.day), 1).getTime() + 4 * 3_600_000) : addDays(startOfDay(now), f.days ?? 14);
  const start = from < now ? now : from;
  const rows = await db.execute<Row>(sql`
    select f.id as film_id, f.key, f.title, f.original_title, f.runtime_minutes, f.age_rating, f.genres, f.dubbed, f.subtitles,
      (select jsonb_build_object('variants', i.variants, 'width', i.width, 'height', i.height, 'dominant', i.dominant, 'sourceUrl', i.source_url, 'origin', i.origin, 'credit', i.credit, 'creditUrl', i.credit_url) from images i where i.id = coalesce(f.poster_image_id, e.image_id) and i.status = 'ok') as poster,
      e.image_url,
      e.importance, v.id as venue_id, v.name as venue_name, case when v.is_placeholder then null else v.slug end as venue_slug, v.city, e.slug as event_slug, e.id as event_id,
      o.starts_at::text as starts_at, o.ticket_url, o.sold_out
    from events e
    join films f on f.id = e.film_id
    join event_occurrences o on o.event_id = e.id and o.status <> 'cancelled' and o.starts_at >= ${start} and o.starts_at < ${to}
    left join venues v on v.id = e.venue_id
    where e.kind = 'film' and e.status <> 'cancelled' ${hideSeedEvents() ? sql`and not e.is_seed` : sql``}
      ${f.cinema ? sql`and v.slug = ${f.cinema}` : sql``}
      ${f.dubbed ? sql`and f.dubbed` : sql``}
      ${f.ageMax != null ? sql`and coalesce(nullif(regexp_replace(coalesce(f.age_rating, ''), '\\D', '', 'g'), '')::int, 0) <= ${f.ageMax}` : sql``}
    order by f.title, v.name, o.starts_at`);
  const films = new Map<string, FilmCard>();
  for (const r of rows.rows) {
    let film = films.get(r.film_id);
    if (!film) {
      film = {
        id: r.film_id,
        key: r.key,
        title: r.title,
        originalTitle: r.original_title,
        runtimeMinutes: r.runtime_minutes,
        ageRating: r.age_rating,
        genres: r.genres ?? [],
        dubbed: r.dubbed,
        subtitles: r.subtitles,
        poster: pictureFrom(r.poster as never) ?? committedImage({ filmKey: r.key, title: r.title }),
        aliases: [],
        cuts: languageCut(r.title).cut ? [languageCut(r.title).cut!] : r.dubbed ? ["is"] : [],
        eventSlug: r.event_slug,
        importance: r.importance,
        cinemas: [],
        showings: 0,
      };
      films.set(r.film_id, film);
    }
    if (!film.poster) film.poster = pictureFrom(r.poster as never) ?? committedImage({ filmKey: r.key, title: r.title });
    let cinema = film.cinemas.find((c) => c.venueId === r.venue_id);
    if (!cinema) {
      cinema = { venueId: r.venue_id, venueName: r.venue_name, venueSlug: r.venue_slug, city: r.city, eventSlug: r.event_slug, times: [] };
      film.cinemas.push(cinema);
    }
    cinema.times.push({ startsAt: new Date(r.starts_at), ticketUrl: safeLinkHref(r.ticket_url), soldOut: r.sold_out, eventSlug: r.event_slug, eventId: r.event_id });
    film.showings++;
  }
  // Most showings first, then title: the big releases lead the wall.
  return borrowVariantPosters(mergeLanguageCuts([...films.values()])).sort((a, b) => b.showings - a.showings || a.title.localeCompare(b.title, "is"));
}

/** The work behind a cinema title: language cut and subtitle notes removed. */
function filmBase(title: string): string {
  return workKey(title.replace(/\s*\([^)]*(?:sub|texti)[^)]*\)/gi, ""));
}

/** Language cuts of one film are one card: one title, every cinema, and a badge per cut. */
function mergeLanguageCuts(films: FilmCard[]): FilmCard[] {
  const grouped = new Map<string, FilmCard>();
  for (const film of films) {
    const base = filmBase(film.title);
    const prev = grouped.get(base);
    if (!prev) {
      grouped.set(base, { ...film, title: languageCut(film.title).base });
      continue;
    }
    prev.aliases.push(film.key);
    for (const cinema of film.cinemas) {
      const hit = prev.cinemas.find((item) => item.venueId === cinema.venueId);
      if (!hit) {
        prev.cinemas.push(cinema);
        continue;
      }
      for (const time of cinema.times) {
        if (!hit.times.some((item) => item.startsAt.getTime() === time.startsAt.getTime())) hit.times.push(time);
      }
    }
    prev.showings += film.showings;
    if (!prev.poster) prev.poster = film.poster;
    prev.cuts = mergeCuts(prev, film);
    prev.dubbed = prev.dubbed || film.dubbed || prev.cuts.includes("is");
  }
  return [...grouped.values()];
}

export type FilmDetail = FilmCard & { description: string | null; days: { day: string; cinemas: CinemaTimes[] }[] };

/** One film with its showtimes per day per cinema for the next 14 days. */
export { filmSlug };

export async function getFilm(key: string, now = new Date()): Promise<FilmDetail | null> {
  const all = await listFilms({}, now);
  const film = all.find((f) => f.key === key || filmSlug(f.key) === key || f.aliases.some((alias) => alias === key || filmSlug(alias) === key));
  if (!film) return null;
  const desc = await getDb().execute<{ description: string | null }>(sql`select e.description from events e where e.film_id = ${film.id} and e.description is not null order by length(e.description) desc limit 1`);
  const byDay = new Map<string, Map<string, CinemaTimes>>();
  for (const c of film.cinemas) {
    for (const t of c.times) {
      const day = new Date(t.startsAt.getTime() - 4 * 3_600_000).toISOString().slice(0, 10);
      const m = byDay.get(day) ?? new Map<string, CinemaTimes>();
      const ct = m.get(c.venueId) ?? { ...c, times: [] };
      ct.times.push(t);
      m.set(c.venueId, ct);
      byDay.set(day, m);
    }
  }
  return {
    ...film,
    description: desc.rows[0]?.description ?? null,
    days: [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, m]) => ({ day, cinemas: [...m.values()] })),
  };
}

/** Cinemas with a showing in the next 14 days, for the filter. */
export async function listCinemas(now = new Date()): Promise<{ slug: string; name: string; city: string | null; films: number }[]> {
  const r = await getDb().execute<{ slug: string; name: string; city: string | null; films: number }>(sql`
    select v.slug, v.name, v.city, count(distinct e.film_id)::int as films
    from events e join venues v on v.id = e.venue_id
    join event_occurrences o on o.event_id = e.id and o.status <> 'cancelled' and o.starts_at >= ${now} and o.starts_at < ${addDays(startOfDay(now), 14)}
    where e.kind = 'film' and not v.is_placeholder
    group by v.id order by 4 desc, v.name`);
  return r.rows;
}
