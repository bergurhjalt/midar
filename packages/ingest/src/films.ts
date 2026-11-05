import { events, films, getDb, type Database } from "@midar/db";
import { and, eq, isNull, sql } from "drizzle-orm";
import { normalize } from "./text";

/**
 * One film across cinemas. Sambíóin lists a film once per cinema and the other cinemas once
 * each, so /bio groups by `films.key`: the normalised title with format and language suffixes
 * removed ("Wicked: For Good (ísl. tal) 3D" → "wicked for good"). The film row keeps the facts
 * the cinema gave (runtime, rating, genres, dubbing, subtitles) and the first poster.
 */
export function filmKey(title: string): string {
  return normalize(
    title
      .replace(/\((?:ísl\.?|íslenskt|enskt|english|icelandic)[^)]*\)/gi, " ")
      .replace(/\b(ísl\.?\s*tal|enskt tal|íslenskur texti|enskur texti|með (íslenskum|enskum) texta|english subtitles|icelandic subtitles)\b/gi, " ")
      .replace(/\b(2d|3d|4dx|imax|atmos|forsýning|frumsýning|sérsýning|premiere|preview|sing[- ]?along)\b/gi, " ")
      .replace(/\s*[-–:|]\s*(2d|3d)\s*$/i, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

export type FilmFacts = { originalTitle?: string | null; runtimeMinutes?: number | null; ageRating?: string | null; genres?: string[]; dubbed?: boolean; subtitles?: string | null };

/** Finds or creates the film for a title and fills empty facts. */
export async function upsertFilm(db: Database, title: string, facts: FilmFacts): Promise<string> {
  const key = filmKey(title) || normalize(title);
  const [row] = await db
    .insert(films)
    .values({
      key,
      title: title.replace(/\s*\((?:ísl\.?|íslenskt)[^)]*\)\s*/i, " ").replace(/\s{2,}/g, " ").trim() || title,
      originalTitle: facts.originalTitle ?? null,
      runtimeMinutes: facts.runtimeMinutes ?? null,
      ageRating: facts.ageRating ?? null,
      genres: facts.genres ?? [],
      dubbed: facts.dubbed ?? false,
      subtitles: facts.subtitles ?? null,
    })
    .onConflictDoUpdate({
      target: films.key,
      set: {
        originalTitle: sql`coalesce(${films.originalTitle}, excluded.original_title)`,
        runtimeMinutes: sql`coalesce(${films.runtimeMinutes}, excluded.runtime_minutes)`,
        ageRating: sql`coalesce(${films.ageRating}, excluded.age_rating)`,
        genres: sql`case when cardinality(${films.genres}) = 0 then excluded.genres else ${films.genres} end`,
        dubbed: sql`${films.dubbed} or excluded.dubbed`,
        subtitles: sql`coalesce(${films.subtitles}, excluded.subtitles)`,
      },
    })
    .returning({ id: films.id });
  return row!.id;
}

/** Posters: the first stored image among a film's events becomes the film poster. */
export async function fillFilmPosters(db: Database = getDb()): Promise<{ updated: number }> {
  const r = await db.execute(sql`
    update films f set poster_image_id = p.image_id
    from (select distinct on (e.film_id) e.film_id, e.image_id from events e where e.film_id is not null and e.image_id is not null order by e.film_id, e.importance desc) p
    where p.film_id = f.id and f.poster_image_id is null`);
  return { updated: r.rowCount ?? 0 };
}

/** Films and age limits from the cinema's rating: "12" → 12, "Leyfð" → 0. */
export async function fillFilmAges(db: Database = getDb()): Promise<{ updated: number }> {
  const r = await db.execute(sql`
    update events e set age_min = case when f.age_rating ~ '^\\d+' then (regexp_match(f.age_rating, '^(\\d+)'))[1]::int else 0 end
    from films f where f.id = e.film_id and e.age_min is null and f.age_rating is not null`);
  return { updated: r.rowCount ?? 0 };
}

/** Events of kind film without a film row (ingested before films existed) are linked by title. */
export async function linkOrphanFilms(db: Database = getDb()): Promise<{ linked: number }> {
  const rows = await db.select({ id: events.id, title: events.title, titleEn: events.titleEn }).from(events).where(and(eq(events.kind, "film"), isNull(events.filmId)));
  let linked = 0;
  for (const r of rows) {
    const id = await upsertFilm(db, r.title, { originalTitle: r.titleEn });
    await db.update(events).set({ filmId: id }).where(eq(events.id, r.id));
    linked++;
  }
  return { linked };
}
