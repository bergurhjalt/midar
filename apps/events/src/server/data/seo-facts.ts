import { getDb } from "@midar/db";
import { sql } from "drizzle-orm";
import { hideSeedEvents } from "@/lib/seed";

/**
 * Counted facts about a venue for its title and meta description: how many events are coming up
 * and which categories they fall in, most first. Only what the listings show, nothing guessed.
 */
export async function venueFacts(venueId: string, now = new Date()): Promise<{ upcoming: number; categories: { slug: string; name: string }[] }> {
  const seed = hideSeedEvents() ? sql`and not e.is_seed` : sql``;
  const r = await getDb().execute<{ slug: string | null; name: string | null; n: number; total: number }>(sql`
    with upcoming as (
      select distinct e.id from events e
      join event_occurrences o on o.event_id = e.id
      where e.venue_id = ${venueId} and e.status <> 'cancelled' and o.status <> 'cancelled' and o.starts_at >= ${now} ${seed}
    )
    select c.slug, c.name, count(*)::int as n, (select count(*)::int from upcoming) as total
    from upcoming u
    left join event_categories ec on ec.event_id = u.id
    left join categories c on c.id = ec.category_id
    group by c.slug, c.name
    order by n desc, c.slug
    limit 4`);
  const total = r.rows[0]?.total ?? 0;
  return { upcoming: total, categories: r.rows.filter((x): x is typeof x & { slug: string; name: string } => Boolean(x.slug && x.name)).map((x) => ({ slug: x.slug, name: x.name })) };
}
