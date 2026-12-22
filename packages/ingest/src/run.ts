import { getDb, type Database } from "@midar/db";
import { sql } from "drizzle-orm";
import type { IngestEvent, IngestResult, IngestRunSummary } from "./types";
import { ingestEvent, type UpsertOptions } from "./upsert";
import { loadVenueMatcher } from "./venues";

export type IngestRun = {
  readonly source: string;
  readonly startedAt: Date;
  ingest(event: IngestEvent): Promise<IngestResult>;
  /**
   * Completes the run. This source lets go of every future occurrence it listed before and did not
   * list in this run (its occurrence_sources link goes). An occurrence that no source lists any more
   * is marked cancelled (soft; never deleted). A showing another source still lists stays, so a
   * merged event (tix and Hvirfill) never loses the other source's showings.
   * Only call this after a complete, successful crawl of the source, otherwise a
   * partial crawl would cancel everything it missed.
   */
  finish(): Promise<IngestRunSummary>;
};

/** Start an ingest run for one source. Uses the database clock so app/DB clock skew can't matter. */
export async function startIngestRun(source: string, db: Database = getDb(), opts: UpsertOptions = {}): Promise<IngestRun> {
  const rows = await db.execute<{ now: string }>(sql`select now()::text as now`);
  const startedAt = new Date(rows.rows[0]!.now);
  const counts = { created: 0, updated: 0, unchanged: 0 };
  const upsertOpts: UpsertOptions = { ...opts, venues: opts.venues ?? (await loadVenueMatcher(db)) };

  return {
    source,
    startedAt,
    async ingest(event) {
      if (event.source !== source) throw new Error(`Run is for "${source}", got event from "${event.source}"`);
      const r = await ingestEvent(event, db, upsertOpts);
      if (r.unchanged) counts.unchanged++;
      else if (r.created) counts.created++;
      else counts.updated++;
      return r;
    },
    async finish() {
      return { source, ...counts, cancelledOccurrences: await releaseUnseen(db, source, startedAt) };
    },
  };
}

/**
 * One statement (neon-http has no interactive transactions): drop `source`'s links to future
 * occurrences it has not seen since `startedAt`, then cancel those of them no source links any more.
 * Returns how many were cancelled.
 */
export async function releaseUnseen(db: Database, source: string, startedAt: Date): Promise<number> {
  const r = await db.execute<{ n: number }>(sql`
    with dropped as (
      delete from occurrence_sources l
      using event_occurrences o
      where l.occurrence_id = o.id and l.source_name = ${source}
        and o.starts_at > now() and l.last_seen_at < ${startedAt}
      returning l.occurrence_id
    ),
    cancelled as (
      update event_occurrences o set status = 'cancelled'
      where o.id in (select occurrence_id from dropped) and o.status <> 'cancelled'
        and not exists (select 1 from occurrence_sources l where l.occurrence_id = o.id and l.source_name <> ${source})
      returning o.id
    )
    select count(*)::int as n from cancelled`);
  return Number(r.rows[0]?.n ?? 0);
}
