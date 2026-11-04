import "server-only";
import { eventDuplicates, events as e, getDb, ingestRuns, venues, type IngestRun } from "@midar/db";
import { ADAPTERS, mergeVenueInto as mergeVenues, type Adapter } from "@midar/ingest";
import { desc, eq, sql } from "drizzle-orm";

export type SourceStatus = {
  adapter: Adapter;
  events: number;
  upcoming: number;
  lastRun: IngestRun | null;
  lastOk: Date | null;
};

/** One row per registered adapter with its latest run and what it has in the database. */
export async function ingestOverview(): Promise<{ sources: SourceStatus[]; running: number; seedEvents: number }> {
  const db = getDb();
  const [counts, runs, seed] = await Promise.all([
    db.execute<{ source_name: string; events: number; upcoming: number }>(sql`
      select s.source_name, count(distinct s.event_id)::int as events,
        count(distinct s.event_id) filter (where exists (
          select 1 from event_occurrences o where o.event_id = s.event_id and o.status <> 'cancelled' and o.starts_at >= now()))::int as upcoming
      from sources s where s.kind = 'event' group by s.source_name`),
    db.execute<IngestRun & { last_ok: string | null }>(sql`
      select r.*, (select max(finished_at) from ingest_runs r2 where r2.source_name = r.source_name and r2.status = 'ok')::text as last_ok
      from ingest_runs r
      where r.id in (select distinct on (source_name) id from ingest_runs order by source_name, started_at desc)`),
    db.select({ n: sql<number>`count(*)::int` }).from(e).where(eq(e.isSeed, true)),
  ]);
  const byName = new Map(counts.rows.map((r) => [r.source_name, r]));
  // db.execute returns snake_case columns; map them onto the drizzle row shape.
  const lastByName = new Map<string, IngestRun & { last_ok: string | null }>();
  for (const r of runs.rows as unknown as Record<string, unknown>[]) {
    lastByName.set(String(r.source_name), {
      id: String(r.id),
      sourceName: String(r.source_name),
      trigger: r.trigger as IngestRun["trigger"],
      status: r.status as IngestRun["status"],
      startedAt: new Date(String(r.started_at)),
      finishedAt: r.finished_at ? new Date(String(r.finished_at)) : null,
      fetched: Number(r.fetched),
      created: Number(r.created),
      updated: Number(r.updated),
      skipped: Number(r.skipped),
      failed: Number(r.failed),
      cancelled: Number(r.cancelled),
      merged: Number(r.merged),
      requests: Number(r.requests),
      error: (r.error as string | null) ?? null,
      log: (r.log as string[]) ?? [],
      last_ok: (r.last_ok as string | null) ?? null,
    });
  }
  const list: SourceStatus[] = ADAPTERS.map((adapter) => {
    const c = byName.get(adapter.name);
    const last = lastByName.get(adapter.name) ?? null;
    return {
      adapter,
      events: c?.events ?? 0,
      upcoming: c?.upcoming ?? 0,
      lastRun: last,
      lastOk: last?.last_ok ? new Date(last.last_ok) : null,
    };
  });
  return { sources: list, running: list.filter((s) => s.lastRun?.status === "running").length, seedEvents: seed[0]?.n ?? 0 };
}

export async function recentRuns(limit = 40): Promise<IngestRun[]> {
  return getDb().select().from(ingestRuns).orderBy(desc(ingestRuns.startedAt)).limit(limit);
}

export async function getRun(id: string): Promise<IngestRun | null> {
  const [row] = await getDb().select().from(ingestRuns).where(eq(ingestRuns.id, id)).limit(1);
  return row ?? null;
}

// ---------------------------------------------------------------------------
// Review queue

export type VenueForReview = {
  id: string;
  name: string;
  slug: string;
  address: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  events: number;
  sourceNames: string | null;
  createdAt: Date;
  /** Best guess at an existing venue this might be, by trigram similarity. */
  suggestion: { id: string; name: string; similarity: number } | null;
};

export async function venuesForReview(): Promise<VenueForReview[]> {
  const db = getDb();
  const rows = await db.execute<{
    id: string;
    name: string;
    slug: string;
    address: string | null;
    city: string | null;
    lat: number | null;
    lng: number | null;
    events: number;
    source_names: string | null;
    created_at: string;
    sug_id: string | null;
    sug_name: string | null;
    sug_sim: number | null;
  }>(sql`
    select v.id, v.name, v.slug, v.address, v.city, v.lat, v.lng, v.created_at::text,
      (select count(*) from events ev where ev.venue_id = v.id)::int as events,
      (select string_agg(distinct s.source_name, ', ') from sources s join events ev on ev.id = s.event_id where ev.venue_id = v.id) as source_names,
      sug.id as sug_id, sug.name as sug_name, sug.sim as sug_sim
    from venues v
    left join lateral (
      select v2.id, v2.name, similarity(unaccent(lower(v2.name)), unaccent(lower(v.name))) as sim
      from venues v2 where v2.id <> v.id and v2.needs_review = false and not v2.is_placeholder
      order by sim desc limit 1
    ) sug on sug.sim >= 0.3
    where v.needs_review = true
    order by v.created_at desc`);
  return rows.rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    address: r.address,
    city: r.city,
    lat: r.lat,
    lng: r.lng,
    events: Number(r.events),
    sourceNames: r.source_names,
    createdAt: new Date(r.created_at),
    suggestion: r.sug_id ? { id: r.sug_id, name: r.sug_name!, similarity: Number(r.sug_sim) } : null,
  }));
}

export type DuplicateForReview = {
  id: string;
  score: number;
  reason: string;
  createdAt: Date;
  a: { id: string; title: string; slug: string; venue: string | null; sources: string | null; nextStart: Date | null };
  b: { id: string; title: string; slug: string; venue: string | null; sources: string | null; nextStart: Date | null };
};

export async function duplicatesForReview(): Promise<DuplicateForReview[]> {
  const db = getDb();
  const side = (alias: string) => sql.raw(`
    ${alias}.id as ${alias}_id, ${alias}.title as ${alias}_title, ${alias}.slug as ${alias}_slug,
    (select name from venues vv where vv.id = ${alias}.venue_id) as ${alias}_venue,
    (select string_agg(distinct s.source_name, ', ') from sources s where s.event_id = ${alias}.id) as ${alias}_sources,
    (select min(o.starts_at) from event_occurrences o where o.event_id = ${alias}.id and o.starts_at >= now() and o.status <> 'cancelled')::text as ${alias}_next`);
  const rows = await db.execute<Record<string, string | null>>(sql`
    select d.id, d.score::text as score, d.reason, d.created_at::text as created_at, ${side("a")}, ${side("b")}
    from event_duplicates d join events a on a.id = d.event_id join events b on b.id = d.duplicate_id
    where d.status = 'pending' order by d.score desc, d.created_at desc`);
  const pick = (r: Record<string, string | null>, p: string) => ({
    id: r[`${p}_id`]!,
    title: r[`${p}_title`]!,
    slug: r[`${p}_slug`]!,
    venue: r[`${p}_venue`] ?? null,
    sources: r[`${p}_sources`] ?? null,
    nextStart: r[`${p}_next`] ? new Date(r[`${p}_next`]!) : null,
  });
  return rows.rows.map((r) => ({ id: r.id!, score: Number(r.score), reason: r.reason!, createdAt: new Date(r.created_at!), a: pick(r, "a"), b: pick(r, "b") }));
}

export type UncategorisedRow = { id: string; title: string; venue: string | null; sources: string | null; nextStart: Date | null };

/** Upcoming real events with no category, soonest first, plus the total they are a share of. */
export async function uncategorisedEvents(): Promise<{ items: UncategorisedRow[]; total: number }> {
  const db = getDb();
  const upcoming = sql`exists (select 1 from event_occurrences o where o.event_id = e.id and o.starts_at >= now() and o.status <> 'cancelled')`;
  const [rows, total] = await Promise.all([
    db.execute<{ id: string; title: string; venue: string | null; sources: string | null; next_start: string | null }>(sql`
      select e.id, e.title, case when v.is_placeholder then coalesce(v.address, v.city) else v.name end as venue,
        (select string_agg(distinct s.source_name, ', ') from sources s where s.event_id = e.id and s.kind = 'event') as sources,
        (select min(o.starts_at) from event_occurrences o where o.event_id = e.id and o.starts_at >= now() and o.status <> 'cancelled')::text as next_start
      from events e left join venues v on v.id = e.venue_id
      where not e.is_seed and ${upcoming}
        and not exists (select 1 from event_categories ec where ec.event_id = e.id)
      order by next_start nulls last limit 300`),
    db.execute<{ n: number }>(sql`select count(*)::int as n from events e where not e.is_seed and ${upcoming}`),
  ]);
  return {
    items: rows.rows.map((r) => ({ id: r.id, title: r.title, venue: r.venue, sources: r.sources, nextStart: r.next_start ? new Date(r.next_start) : null })),
    total: Number(total.rows[0]?.n ?? 0),
  };
}

export async function reviewCounts(): Promise<{ venues: number; duplicates: number }> {
  const db = getDb();
  const [[v], [d]] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(venues).where(eq(venues.needsReview, true)),
    db.select({ n: sql<number>`count(*)::int` }).from(eventDuplicates).where(eq(eventDuplicates.status, "pending")),
  ]);
  return { venues: v?.n ?? 0, duplicates: d?.n ?? 0 };
}

/** Approve: the venue is real and distinct. */
export async function approveVenue(id: string): Promise<void> {
  await getDb().update(venues).set({ needsReview: false }).where(eq(venues.id, id));
}

/** Merge a reviewed venue into an existing one. See mergeVenueInto in @midar/ingest. */
export async function mergeVenueInto(id: string, targetId: string): Promise<void> {
  return mergeVenues(getDb(), id, targetId);
}
