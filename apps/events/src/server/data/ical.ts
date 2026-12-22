import "server-only";
import { getDb } from "@midar/db";
import { sql, type SQL } from "drizzle-orm";
import { hideSeedEvents } from "@/lib/seed";

export type FeedKind = "stadur" | "flokkur" | "hatid" | "plan" | "vidburdur";

type Row = {
  occurrence_id: string;
  starts_at: Date | string;
  ends_at: Date | string | null;
  all_day: boolean;
  status: string;
  slug: string;
  title: string;
  title_en: string | null;
  venue: string | null;
  address: string | null;
  city: string | null;
  ticket_url: string | null;
  updated_at: Date | string;
};

export type Feed = { name: string; rows: Row[] };

/** How far ahead a subscription feed reaches, and how many showings it carries at most. */
const HORIZON_DAYS = 180;
const MAX_ROWS = 600;

async function nameFor(kind: FeedKind, slug: string): Promise<string | null> {
  const db = getDb();
  const q: Record<FeedKind, SQL> = {
    stadur: sql`select name from venues where slug = ${slug} and not is_placeholder`,
    flokkur: sql`select name from categories where slug = ${slug}`,
    hatid: sql`select name from festivals where slug = ${slug}`,
    plan: sql`select coalesce(title, 'Við förum') as name from plans where id = ${slug}`,
    vidburdur: sql`select title as name from events where slug = ${slug}`,
  };
  const r = await db.execute<{ name: string }>(q[kind]);
  return r.rows[0]?.name ?? null;
}

/** Upcoming showings for one venue, category, festival, plan or event. Null when it does not exist. */
export async function loadFeed(kind: FeedKind, slug: string): Promise<Feed | null> {
  const name = await nameFor(kind, slug);
  if (!name) return null;
  const match: Record<FeedKind, SQL> = {
    stadur: sql`coalesce(o.venue_id, e.venue_id) = (select id from venues where slug = ${slug})`,
    flokkur: sql`exists (select 1 from event_categories ec join categories c on c.id = ec.category_id where ec.event_id = e.id and c.slug = ${slug})`,
    // Only the showings during the festival (day before to day after), not a linked exhibition's whole run.
    hatid: sql`exists (select 1 from festival_events fe join festivals f on f.id = fe.festival_id where fe.event_id = e.id and f.slug = ${slug}
      and o.starts_at >= f.starts_on - interval '1 day' and o.starts_at < f.ends_on + interval '2 days')`,
    plan: sql`exists (select 1 from plan_events pe where pe.event_id = e.id and pe.plan_id = ${slug})`,
    vidburdur: sql`e.slug = ${slug}`,
  };
  const seed = hideSeedEvents() ? sql`and not e.is_seed` : sql``;
  const r = await getDb().execute<Row>(sql`
    select o.id as occurrence_id, o.starts_at, o.ends_at, o.all_day, o.status, e.slug, e.title, e.title_en,
      case when v.is_placeholder then v.address else v.name end as venue, v.address, v.city, o.ticket_url, greatest(e.updated_at, o.updated_at) as updated_at
    from event_occurrences o
    join events e on e.id = o.event_id
    left join venues v on v.id = coalesce(o.venue_id, e.venue_id)
    where ${match[kind]} ${seed}
      and o.starts_at >= now() - interval '1 day' and o.starts_at < now() + make_interval(days => ${HORIZON_DAYS})
      and e.status <> 'cancelled'
    order by o.starts_at
    limit ${MAX_ROWS}`);
  return { name, rows: r.rows };
}
