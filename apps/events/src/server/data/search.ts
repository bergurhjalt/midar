import { getDb } from "@midar/db";
import { sql } from "drizzle-orm";

/** Below this trigram similarity a suggestion is more likely noise than a typo. */
const MIN_SIMILARITY = 0.35;

/**
 * "Áttirðu við: Harpa?" when a search finds nothing: the venue, category or upcoming event name
 * closest to the query by trigram similarity (pg_trgm), accents folded (unaccent). Both extensions
 * are created by the migrations (0002, 0004). Returns null when nothing is close enough or the
 * closest name is the query itself.
 */
export async function suggestTerm(q: string, now = new Date()): Promise<string | null> {
  const term = q.trim().toLowerCase();
  if (term.length < 3) return null;
  const r = await getDb().execute<{ name: string; sim: number }>(sql`
    with names as (
      select v.name from venues v
      union select c.name from categories c
      union select e.title from events e
        where e.status <> 'cancelled' and exists (select 1 from event_occurrences o where o.event_id = e.id and o.status <> 'cancelled' and o.starts_at >= ${now})
    )
    select name, similarity(unaccent(lower(name)), unaccent(${term})) as sim
    from names
    where unaccent(lower(name)) % unaccent(${term})
    order by sim desc, length(name) asc
    limit 1`);
  const best = r.rows[0];
  if (!best || Number(best.sim) < MIN_SIMILARITY) return null;
  return best.name.trim().toLowerCase() === term ? null : best.name;
}
