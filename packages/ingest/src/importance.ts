import { getDb, type Database } from "@midar/db";
import { sql } from "drizzle-orm";

/**
 * Importance: how much an event deserves a slot in a date rail ("Í kvöld", "Um helgina"), so the
 * home page shows the concert at Harpa before the third weekly library drop-in. Searching and
 * category pages are unaffected; they still list everything.
 *
 *   base       ticketed +40 · free one-off (≤ 3 showings in 60 days) +20 · recurring programme 0
 *   boosts     major venue +15 · headline source (ticketing) +10 · festival programme +10
 *              photo +5 · description +3 · source popularity rank up to +10
 *   demotions  long-running exhibition (spans ≥ 14 days or ≥ 10 showings) −25
 *              weekly library session (library venue, ≥ 3 showings) −30
 *              free recurring programme (≥ 8 showings) −10
 *
 * Recomputed in one UPDATE after every ingest run and on demand (`pnpm ingest -- importance`),
 * since showings and sources change with runs. Only rows whose score changed are written.
 */

/** Matched case-insensitively against the venue name. Word boundaries keep "Hof" from matching "Hofsós". */
export const MAJOR_VENUES = [
  "harpa",
  "eldborg",
  "silfurberg",
  "norðurljós",
  "kaldalón",
  "laugardalshöll",
  "þjóðleikhús",
  "borgarleikhús",
  "hof",
  "bæjarbíó",
  "gamla bíó",
  "háskólabíó",
  "iðnó",
  "salurinn",
  "hljómahöll",
  "tjarnarbíó",
  "austurbær",
  "hallgrímskirkja",
  "langholtskirkja",
  "græni hatturinn",
  "íslenska óperan",
  "samkomuhúsið",
];

/** Sources whose listings are ticketed headline events. Matched with LIKE. */
export const HEADLINE_SOURCES = ["tix.is", "%airwaves%"];

const LIBRARY = "bókasafn|bokasafn|library|amtsbókasafn";

export async function recomputeImportance(db: Database = getDb()): Promise<{ updated: number }> {
  const major = `\\m(${MAJOR_VENUES.join("|")})\\M`;
  const headline = sql.join(HEADLINE_SOURCES.map((s) => sql`s.source_name like ${s}`), sql` or `);
  const r = await db.execute(sql`
    with occ as (
      select o.event_id,
        count(*) filter (where o.starts_at < now() + interval '60 days') as n60,
        extract(epoch from (max(o.starts_at) - min(o.starts_at))) / 86400 as span_days,
        bool_or(o.ticket_url is not null or coalesce(o.price_max, 0) > 0) as ticketed
      from event_occurrences o
      where o.status <> 'cancelled' and o.starts_at >= now() - interval '1 day'
      group by o.event_id
    ),
    f as (
      select e.id,
        (coalesce(occ.ticketed, false) or coalesce(e.price_max, 0) > 0) and not e.is_free as ticketed,
        coalesce(occ.n60, 0) as n60,
        coalesce(occ.span_days, 0) as span_days,
        exists (select 1 from event_categories ec join categories c on c.id = ec.category_id
                where ec.event_id = e.id and c.slug = 'syningar') as exhibition,
        coalesce(v.name ~* ${LIBRARY}, false) as library,
        coalesce(v.name ~* ${major} and not v.is_placeholder, false) as major,
        exists (select 1 from sources s where s.event_id = e.id and s.kind = 'event' and (${headline})) as headline,
        exists (select 1 from festival_events fe where fe.event_id = e.id) as festival,
        e.image_url is not null as has_image,
        e.description is not null as has_description,
        e.popularity
      from events e
      left join occ on occ.event_id = e.id
      left join venues v on v.id = e.venue_id
    ),
    scored as (
      select id, (
        case when ticketed then 40 when n60 <= 3 then 20 else 0 end
        + case when major then 15 else 0 end
        + case when headline then 10 else 0 end
        + case when festival then 10 else 0 end
        + case when has_image then 5 else 0 end
        + case when has_description then 3 else 0 end
        + least(greatest(popularity, 0) / 10, 10)
        - case when exhibition and (span_days >= 14 or n60 >= 10) then 25 else 0 end
        - case when library and n60 >= 3 then 30 else 0 end
        - case when not ticketed and n60 >= 8 then 10 else 0 end
      )::int as score
      from f
    )
    update events e set importance = scored.score
    from scored
    where scored.id = e.id and e.importance is distinct from scored.score`);
  return { updated: r.rowCount ?? 0 };
}
