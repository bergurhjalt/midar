import { eventDuplicates, events, getDb, type Database } from "@midar/db";
import { and, eq, or, sql, type SQL } from "drizzle-orm";
import { dice, normalizeTitle } from "./text";
import { venueKey } from "./venues";

/**
 * Cross-source duplicate detection. For each event touched by a run, look at events from
 * other sources with an occurrence within 36 hours of one of its upcoming occurrences.
 *   - title ≥ 0.92 similar, same venue, a start time within 15 minutes: merged automatically
 *   - title ≥ 0.70 similar (or ≥ 0.85 with no venue to compare): queued for admin review
 * Merging keeps one event (prefers real over seed, admin-edited over untouched, then the
 * older one) and moves the other's source rows, occurrences, saves and categories onto it.
 */

type Row = {
  id: string;
  title: string;
  venue_id: string | null;
  venue_name: string | null;
  is_seed: boolean;
  locked: number;
  created_at: string;
  sources: string[];
  starts: string[];
};

const AUTO_TITLE = 0.92;
const QUEUE_TITLE = 0.7;
const QUEUE_TITLE_NO_VENUE = 0.85;
const AUTO_TIME_MS = 15 * 60_000;
const WINDOW_HOURS = 36;

/** neon-http cannot bind a JS array as text[]; bind each element instead. */
function sqlList(values: string[]): SQL {
  return values.length ? sql.join(values.map((v) => sql`${v}`), sql`, `) : sql`null`;
}

async function loadEvent(db: Database, id: string): Promise<Row | null> {
  const r = await db.execute<Row>(sql`
    select e.id, e.title, e.venue_id, v.name as venue_name, e.is_seed, cardinality(e.locked_fields) as locked, e.created_at::text,
      coalesce((select array_agg(distinct s.source_name) from sources s where s.event_id = e.id), '{}') as sources,
      coalesce((select array_agg(o.starts_at::text order by o.starts_at) from event_occurrences o
                where o.event_id = e.id and o.status <> 'cancelled' and o.starts_at >= now() - interval '1 day'), '{}') as starts
    from events e left join venues v on v.id = e.venue_id where e.id = ${id}`);
  return r.rows[0] ?? null;
}

async function loadCandidates(db: Database, ev: Row): Promise<Row[]> {
  if (ev.starts.length === 0) return [];
  const starts = ev.starts.slice(0, 12);
  const from = new Date(new Date(starts[0]!).getTime() - WINDOW_HOURS * 3_600_000);
  const to = new Date(new Date(starts.at(-1)!).getTime() + WINDOW_HOURS * 3_600_000);
  const r = await db.execute<Row>(sql`
    select e.id, e.title, e.venue_id, v.name as venue_name, e.is_seed, cardinality(e.locked_fields) as locked, e.created_at::text,
      coalesce((select array_agg(distinct s.source_name) from sources s where s.event_id = e.id), '{}') as sources,
      coalesce((select array_agg(o2.starts_at::text order by o2.starts_at) from event_occurrences o2
                where o2.event_id = e.id and o2.status <> 'cancelled' and o2.starts_at between ${from} and ${to}), '{}') as starts
    from events e left join venues v on v.id = e.venue_id
    where e.id <> ${ev.id}
      and exists (select 1 from event_occurrences o where o.event_id = e.id and o.status <> 'cancelled' and o.starts_at between ${from} and ${to})
      and not exists (select 1 from sources s where s.event_id = e.id and s.source_name in (${sqlList(ev.sources)}))
    limit 300`);
  return r.rows;
}

function venueMatch(a: Row, b: Row): "same" | "unknown" | "different" {
  if (a.venue_id && b.venue_id) {
    if (a.venue_id === b.venue_id) return "same";
    if (a.venue_name && b.venue_name && dice(venueKey(a.venue_name), venueKey(b.venue_name)) >= 0.8) return "same";
    return "different";
  }
  return "unknown";
}

function closestStart(a: string[], b: string[]): number {
  let best = Number.POSITIVE_INFINITY;
  for (const x of a) {
    const tx = new Date(x).getTime();
    for (const y of b) best = Math.min(best, Math.abs(tx - new Date(y).getTime()));
  }
  return best;
}

/** Which of two duplicates survives a merge. */
export function pickKeeper(a: Row, b: Row): [keep: Row, drop: Row] {
  if (a.is_seed !== b.is_seed) return a.is_seed ? [b, a] : [a, b];
  if ((a.locked > 0) !== (b.locked > 0)) return a.locked > 0 ? [a, b] : [b, a];
  return new Date(a.created_at) <= new Date(b.created_at) ? [a, b] : [b, a];
}

/** Moves everything from `dropId` onto `keepId` and deletes `dropId`. Idempotent steps (no transaction on neon-http). */
export async function mergeEvents(db: Database, keepId: string, dropId: string): Promise<void> {
  if (keepId === dropId) return;
  await db.execute(sql`update sources set event_id = ${keepId} where event_id = ${dropId}`);
  await db.execute(sql`
    insert into event_occurrences (event_id, starts_at, ends_at, venue_id, status, price_min, price_max, ticket_url, sold_out, on_sale_at, last_seen_at)
    select ${keepId}, starts_at, ends_at, venue_id, status, price_min, price_max, ticket_url, sold_out, on_sale_at, last_seen_at
    from event_occurrences where event_id = ${dropId}
    on conflict (event_id, starts_at) do update set
      ends_at = coalesce(event_occurrences.ends_at, excluded.ends_at),
      price_min = coalesce(event_occurrences.price_min, excluded.price_min),
      price_max = coalesce(event_occurrences.price_max, excluded.price_max),
      ticket_url = coalesce(event_occurrences.ticket_url, excluded.ticket_url),
      on_sale_at = coalesce(event_occurrences.on_sale_at, excluded.on_sale_at),
      sold_out = event_occurrences.sold_out or excluded.sold_out,
      last_seen_at = greatest(event_occurrences.last_seen_at, excluded.last_seen_at)`);
  await db.execute(sql`
    insert into saved_events (device_id, event_id, created_at)
    select device_id, ${keepId}, created_at from saved_events where event_id = ${dropId}
    on conflict (device_id, event_id) do nothing`);
  await db.execute(sql`
    insert into event_categories (event_id, category_id)
    select ${keepId}, category_id from event_categories where event_id = ${dropId}
    on conflict do nothing`);
  await db.execute(sql`
    update events k set
      description = coalesce(k.description, d.description),
      image_url = coalesce(k.image_url, d.image_url),
      url = coalesce(k.url, d.url),
      venue_id = coalesce(k.venue_id, d.venue_id),
      organizer_id = coalesce(k.organizer_id, d.organizer_id),
      price_min = coalesce(k.price_min, d.price_min),
      price_max = coalesce(k.price_max, d.price_max),
      is_free = k.is_free or d.is_free,
      popularity = greatest(k.popularity, d.popularity),
      is_seed = k.is_seed and d.is_seed,
      locked_fields = (select coalesce(array_agg(distinct f), '{}') from unnest(k.locked_fields || d.locked_fields) f)
    from events d where k.id = ${keepId} and d.id = ${dropId}`);
  // The losing slug (and any slug that already redirected to it) now 301s to the keeper.
  await db.execute(sql`update slug_redirects set event_id = ${keepId} where event_id = ${dropId}`);
  await db.execute(sql`
    insert into slug_redirects (from_slug, event_id) select slug, ${keepId} from events where id = ${dropId}
    on conflict (from_slug) do update set event_id = excluded.event_id`);
  await db.delete(events).where(eq(events.id, dropId));
}

export type DedupeReport = { merged: number; queued: number; details: string[] };

export async function dedupeEvents(eventIds: Iterable<string>, db: Database = getDb(), log: (m: string) => void = () => {}): Promise<DedupeReport> {
  const report: DedupeReport = { merged: 0, queued: 0, details: [] };
  const gone = new Set<string>();
  for (const id of eventIds) {
    if (gone.has(id)) continue;
    const ev = await loadEvent(db, id);
    if (!ev) continue;
    const title = normalizeTitle(ev.title);
    if (title.length < 4) continue;
    for (const c of await loadCandidates(db, ev)) {
      if (gone.has(c.id)) continue;
      const sim = dice(title, normalizeTitle(c.title));
      if (sim < QUEUE_TITLE) continue;
      const vm = venueMatch(ev, c);
      if (vm === "different" && sim < 0.97) continue;
      const dt = closestStart(ev.starts, c.starts);
      const [a, b] = ev.id < c.id ? [ev.id, c.id] : [c.id, ev.id];
      if (sim >= AUTO_TITLE && vm === "same" && dt <= AUTO_TIME_MS) {
        const [keep, drop] = pickKeeper(ev, c);
        await mergeEvents(db, keep.id, drop.id);
        gone.add(drop.id);
        report.merged++;
        const line = `merged "${drop.title}" [${drop.sources.join(",")}] into "${keep.title}" [${keep.sources.join(",")}] (title ${sim.toFixed(2)}, Δ ${Math.round(dt / 60_000)} min)`;
        report.details.push(line);
        log(line);
        if (drop.id === ev.id) break; // the event we were examining is gone; move on
        continue;
      }
      if (sim >= QUEUE_TITLE && (vm !== "unknown" || sim >= QUEUE_TITLE_NO_VENUE)) {
        const existing = await db
          .select({ status: eventDuplicates.status })
          .from(eventDuplicates)
          .where(and(eq(eventDuplicates.eventId, a), eq(eventDuplicates.duplicateId, b)))
          .limit(1);
        if (existing.length) continue; // already pending or dismissed
        const reason = `titill ${Math.round(sim * 100)}%, ${vm === "same" ? "sami staður" : vm === "different" ? "annar staður" : "staður óþekktur"}, ${Number.isFinite(dt) ? `${Math.round(dt / 3_600_000)} klst. á milli` : "engin sameiginleg dagsetning"}`;
        await db.insert(eventDuplicates).values({ eventId: a, duplicateId: b, score: sim, reason }).onConflictDoNothing();
        report.queued++;
        report.details.push(`queued "${ev.title}" ~ "${c.title}" (${reason})`);
      }
    }
  }
  return report;
}

/** Admin action: resolve a queued pair. */
export async function resolveDuplicate(id: string, action: "merge" | "dismiss", db: Database = getDb()): Promise<void> {
  const [row] = await db.select().from(eventDuplicates).where(eq(eventDuplicates.id, id)).limit(1);
  if (!row) throw new Error("Tvítekning fannst ekki.");
  if (action === "dismiss") {
    await db.update(eventDuplicates).set({ status: "dismissed", resolvedAt: sql`now()` }).where(eq(eventDuplicates.id, id));
    return;
  }
  const [a, b] = await Promise.all([loadEvent(db, row.eventId), loadEvent(db, row.duplicateId)]);
  if (!a || !b) {
    await db.delete(eventDuplicates).where(or(eq(eventDuplicates.id, id), eq(eventDuplicates.eventId, row.eventId), eq(eventDuplicates.duplicateId, row.duplicateId)));
    return;
  }
  const [keep, drop] = pickKeeper(a, b);
  await mergeEvents(db, keep.id, drop.id); // the pair row cascades away with the dropped event
}
