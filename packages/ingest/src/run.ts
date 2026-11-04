import { eventOccurrences, getDb, sources, type Database } from "@midar/db";
import { and, eq, gt, inArray, lt, ne, sql } from "drizzle-orm";
import type { IngestEvent, IngestResult, IngestRunSummary } from "./types";
import { ingestEvent, type UpsertOptions } from "./upsert";
import { loadVenueMatcher } from "./venues";

export type IngestRun = {
  readonly source: string;
  readonly startedAt: Date;
  ingest(event: IngestEvent): Promise<IngestResult>;
  /**
   * Completes the run: every future, non-cancelled occurrence of this source's events
   * that was not seen during the run is marked cancelled (soft; never deleted).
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
      const sourceEvents = db
        .select({ id: sources.eventId })
        .from(sources)
        .where(and(eq(sources.sourceName, source), eq(sources.kind, "event")));
      const cancelled = await db
        .update(eventOccurrences)
        .set({ status: "cancelled" })
        .where(
          and(
            inArray(eventOccurrences.eventId, sourceEvents),
            gt(eventOccurrences.startsAt, sql`now()`),
            lt(eventOccurrences.lastSeenAt, startedAt),
            ne(eventOccurrences.status, "cancelled"),
          ),
        )
        .returning({ id: eventOccurrences.id });
      return { source, ...counts, cancelledOccurrences: cancelled.length };
    },
  };
}
