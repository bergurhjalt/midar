import { getDb, ingestRuns, sources, syncTaxonomy, type Database, type IngestTrigger } from "@midar/db";
import { and, eq, sql } from "drizzle-orm";
import type { Adapter, AdapterContext, KnownSource } from "./adapters/types";
import { dedupeEvents } from "./dedupe";
import { cleanupVenues } from "./venue-cleanup";
import { recomputeImportance } from "./importance";
import { autoLinkFestivals } from "./festivals";
import { classifyEvents, detectAccessibility, detectAges, retireRunDays } from "./classify";
import { fillFilmAges, fillFilmPosters } from "./films";
import { geocodeVenues } from "./geocode";
import { enrichImages } from "./images/pipeline";
import { createHttpClient, RobotsDisallowedError } from "./http";
import { applyContentPolicy } from "./policy";
import { getAdapter } from "./registry";
import { startIngestRun } from "./run";
import type { IngestEvent } from "./types";

export type RunOptions = {
  trigger: IngestTrigger;
  db?: Database;
  /** Stop after this many events. */
  limit?: number;
  /** Parse and report, write nothing. */
  dryRun?: boolean;
  /** Wall-clock budget for the adapter. Default 240 s (fits a 300 s serverless function). */
  deadlineMs?: number;
  onLog?: (line: string) => void;
  /** Dry runs call this with every event instead of writing it. */
  onEvent?: (event: IngestEvent) => void;
};

export type RunReport = {
  runId: string | null;
  source: string;
  status: "ok" | "failed";
  fetched: number;
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  cancelled: number;
  merged: number;
  queued: number;
  venuesCreated: number;
  requests: number;
  partial: string | null;
  error: string | null;
  durationMs: number;
  log: string[];
};

const LOG_KEEP = 300;

/** A run still "running" after this long died (function timeout, killed CLI); its claim lapses. */
export const RUN_LEASE_MINUTES = 20;

/** Postgres unique_violation on the one-running-run index, through either driver's error shape. */
function isRunClash(err: unknown): boolean {
  for (let e: unknown = err, i = 0; e && i < 4; e = (e as { cause?: unknown }).cause, i++) {
    const x = e as { code?: string; message?: string; constraint?: string };
    if (x.code === "23505" || x.constraint === "ingest_runs_one_running_uq" || /ingest_runs_one_running_uq/.test(x.message ?? "")) return true;
  }
  return false;
}

/**
 * Claims the source for one run: inserts its "running" row, which a partial unique index allows once
 * per source. A manual run and the cron for the same source therefore never overlap; the second one
 * gets null and stops. A session advisory lock would not hold here: Neon over HTTP runs every query in
 * its own session (see DECISIONS.md). A claim older than RUN_LEASE_MINUTES is closed as failed first.
 */
export async function claimRun(db: Database, source: string, trigger: IngestTrigger): Promise<string | null> {
  await db.execute(sql`
    update ingest_runs set status = 'failed', finished_at = now(), error = coalesce(error, 'Keyrslan stöðvaðist án niðurstöðu')
    where source_name = ${source} and status = 'running' and started_at < now() - make_interval(mins => ${RUN_LEASE_MINUTES})`);
  try {
    const [row] = await db.insert(ingestRuns).values({ sourceName: source, trigger, status: "running" }).returning({ id: ingestRuns.id });
    return row!.id;
  } catch (err) {
    if (isRunClash(err)) return null;
    throw err;
  }
}

function validate(ev: IngestEvent, now: Date): string | null {
  if (!ev.title?.trim()) return "missing title";
  if (!ev.externalId) return "missing externalId";
  if (!Array.isArray(ev.occurrences) || ev.occurrences.length === 0) return "no occurrences";
  for (const o of ev.occurrences) {
    if (!(o.startsAt instanceof Date) || Number.isNaN(o.startsAt.getTime())) return "invalid startsAt";
    if (o.endsAt && o.endsAt < o.startsAt) return "endsAt before startsAt";
    if (o.startsAt.getTime() > now.getTime() + 3 * 365 * 86_400_000) return "startsAt more than 3 years ahead";
  }
  return null;
}

/** Runs one adapter end to end and records an ingest_runs row. Never throws; failures are in the report. */
export async function runSource(adapterOrName: Adapter | string, opts: RunOptions): Promise<RunReport> {
  const adapter = typeof adapterOrName === "string" ? getAdapter(adapterOrName) : adapterOrName;
  const db = opts.db ?? getDb();
  const startedMs = Date.now();
  const log: string[] = [];
  const emit = (line: string) => {
    const stamped = `${new Date().toISOString().slice(11, 19)} ${line}`;
    log.push(stamped);
    if (log.length > LOG_KEEP) log.splice(0, log.length - LOG_KEEP);
    opts.onLog?.(stamped);
  };
  if (!adapter) {
    return finishReport({ runId: null, source: String(adapterOrName), status: "failed", error: `Unknown source "${String(adapterOrName)}"` }, startedMs, log);
  }
  if (adapter.disabled) {
    // No request, no ingest_runs row and no cancellation: the source's stored events stay as they are.
    emit(`${adapter.name} is disabled (${adapter.disabled}); not run`);
    return finishReport({ runId: null, source: adapter.name, status: "failed", error: `disabled: ${adapter.disabled}` }, startedMs, log);
  }

  const report = { runId: null as string | null, source: adapter.name, fetched: 0, created: 0, updated: 0, skipped: 0, failed: 0, cancelled: 0, merged: 0, queued: 0, venuesCreated: 0, requests: 0, partial: null as string | null, error: null as string | null };
  const http = createHttpClient({ log: emit });
  const now = new Date();

  if (!opts.dryRun) {
    // Categories are reference data; a fresh production database gets them from its first run.
    await syncTaxonomy(db).catch((e: unknown) => emit(`taxonomy sync failed: ${String(e)}`));
  }

  if (!opts.dryRun) {
    const runId = await claimRun(db, adapter.name, opts.trigger);
    if (!runId) {
      emit(`${adapter.name} is already running (another run holds it); skipped`);
      return finishReport({ runId: null, source: adapter.name, status: "failed", error: "skipped: another run of this source is in progress" }, startedMs, log);
    }
    report.runId = runId;
  }

  const known = new Map<string, KnownSource>();
  if (!opts.dryRun) {
    const rows = await db
      .select({ externalId: sources.externalId, url: sources.url, raw: sources.raw, lastSeenAt: sources.lastSeenAt })
      .from(sources)
      .where(and(eq(sources.sourceName, adapter.name), eq(sources.kind, "event")));
    for (const r of rows) known.set(r.externalId, r);
  }

  const ctx: AdapterContext = {
    http,
    now,
    log: emit,
    known,
    limit: opts.limit,
    deadline: startedMs + (opts.deadlineMs ?? 240_000),
    markPartial(reason) {
      if (!report.partial) {
        report.partial = reason;
        emit(`partial run: ${reason}`);
      }
    },
  };

  const touched = new Set<string>();
  let status: "ok" | "failed" = "ok";
  try {
    emit(`start ${adapter.name} (${adapter.method}, trigger ${opts.trigger}${opts.dryRun ? ", dry run" : ""})`);
    const run = opts.dryRun ? null : await startIngestRun(adapter.name, db, { factsOnly: adapter.contentPolicy === "facts" });
    for await (const fetched of adapter.fetch(ctx)) {
      const ev = applyContentPolicy(fetched, adapter.contentPolicy);
      report.fetched++;
      const problem = validate(ev, now);
      if (problem) {
        report.failed++;
        emit(`skip "${ev.title ?? ev.externalId}": ${problem}`);
        continue;
      }
      if (opts.dryRun) {
        opts.onEvent?.(ev);
      } else {
        try {
          const r = await run!.ingest(ev);
          if (r.unchanged) report.skipped++;
          else if (r.created) report.created++;
          else report.updated++;
          if (!r.unchanged) touched.add(r.eventId);
          report.venuesCreated += r.venuesCreated.length;
          for (const v of r.venuesCreated) emit(`new venue "${v}" (flagged for review)`);
          if (r.lockedSkipped.length) emit(`"${ev.title}": kept admin-edited ${r.lockedSkipped.join(", ")}`);
        } catch (err) {
          report.failed++;
          emit(`failed "${ev.title}" (${ev.externalId}): ${err instanceof Error ? err.message : String(err)}`);
        }
      }
      if (opts.limit && report.fetched >= opts.limit) {
        ctx.markPartial(`limit ${opts.limit} reached`);
        break;
      }
    }
    if (run) {
      if (report.partial) {
        emit("not cancelling unseen occurrences (partial run)");
      } else if (report.fetched === 0) {
        emit("source returned no events; not cancelling anything (looks like an upstream problem)");
      } else if (report.failed > report.fetched / 2) {
        emit("more than half the events failed; not cancelling anything");
      } else {
        const s = await run.finish();
        report.cancelled = s.cancelledOccurrences;
        if (s.cancelledOccurrences) emit(`cancelled ${s.cancelledOccurrences} occurrence(s) the source no longer lists`);
      }
      const vc = await cleanupVenues(db, emit);
      if (vc.placeholders + vc.merged + vc.approved) emit(`venue cleanup: ${vc.placeholders} turned into placeholders, ${vc.merged} merged, ${vc.approved} auto-approved`);
      if (touched.size) {
        const d = await dedupeEvents(touched, db, emit);
        report.merged = d.merged;
        report.queued = d.queued;
        if (d.queued) emit(`${d.queued} possible duplicate(s) queued for review`);
      }
      const retired = await retireRunDays(db);
      if (retired.cancelled) emit(`${retired.cancelled} run day(s) dropped where another source lists the real showings`);
      const linked = await autoLinkFestivals(db);
      if (linked) emit(`linked ${linked} event(s) to festivals`);
      // Kinds, ages and access from the data just written, then pictures and coordinates within what is left of the budget.
      const kinds = await classifyEvents(db);
      if (kinds.updated) emit(`kind set on ${kinds.updated} event(s)`);
      await detectAges(db);
      await detectAccessibility(db);
      await fillFilmAges(db);
      const left = () => ctx.deadline + 50_000 - Date.now();
      if (left() > 15_000) await geocodeVenues(db, { limit: 15, deadline: Date.now() + Math.min(30_000, left() / 2), log: emit });
      // Image downloads run from `pnpm ingest -- images`, not from a Vercel function.
      if (!process.env.VERCEL && left() > 10_000) await enrichImages(db, { limit: 40, deadline: Date.now() + left() - 5_000, log: emit });
      await fillFilmPosters(db);
      const imp = await recomputeImportance(db);
      if (imp.updated) emit(`importance recomputed for ${imp.updated} event(s)`);
    }
  } catch (err) {
    status = "failed";
    report.error = err instanceof RobotsDisallowedError ? `robots.txt forbids ${err.url}` : err instanceof Error ? err.message : String(err);
    emit(`error: ${report.error}`);
  }
  report.requests = http.requests;
  const durationMs = Date.now() - startedMs;
  emit(`done in ${(durationMs / 1000).toFixed(1)} s: ${report.fetched} fetched, ${report.created} new, ${report.updated} updated, ${report.skipped} unchanged, ${report.failed} failed, ${report.cancelled} cancelled, ${report.merged} merged, ${http.requests} request(s)`);

  if (report.runId) {
    await db
      .update(ingestRuns)
      .set({
        status,
        finishedAt: new Date(),
        fetched: report.fetched,
        created: report.created,
        updated: report.updated,
        skipped: report.skipped,
        failed: report.failed,
        cancelled: report.cancelled,
        merged: report.merged,
        requests: report.requests,
        error: report.error ?? (report.partial ? `Hluti: ${report.partial}` : null),
        log,
      })
      .where(eq(ingestRuns.id, report.runId));
  }
  return { ...report, status, durationMs, log };
}

function finishReport(partial: Partial<RunReport> & { source: string; status: "ok" | "failed" }, startedMs: number, log: string[]): RunReport {
  return {
    runId: null,
    fetched: 0,
    created: 0,
    updated: 0,
    skipped: 0,
    failed: 0,
    cancelled: 0,
    merged: 0,
    queued: 0,
    venuesCreated: 0,
    requests: 0,
    partial: null,
    error: null,
    ...partial,
    durationMs: Date.now() - startedMs,
    log,
  };
}

/**
 * Runs every registered adapter in sequence, sharing one time budget. Adapters are ordered by the
 * time of their last run (never-run and longest-waiting first), so a source that was skipped for
 * lack of time goes first on the next invocation instead of starving. Disabled adapters are left
 * out unless `only` names them (then `runSource` refuses them with a "disabled" report).
 */
export async function runAll(opts: RunOptions & { only?: string[]; totalDeadlineMs?: number }): Promise<RunReport[]> {
  const { ADAPTERS, enabledAdapters } = await import("./registry");
  const db = opts.db ?? getDb();
  const startedMs = Date.now();
  const total = opts.totalDeadlineMs ?? 280_000;
  const out: RunReport[] = [];
  const lastRun = new Map<string, number>();
  if (!opts.dryRun) {
    const rows = await db
      .select({ sourceName: ingestRuns.sourceName, last: sql<string>`max(${ingestRuns.startedAt})::text` })
      .from(ingestRuns)
      .groupBy(ingestRuns.sourceName);
    for (const row of rows) lastRun.set(row.sourceName, new Date(row.last).getTime());
  }
  const list = (opts.only?.length ? ADAPTERS.filter((a) => opts.only!.includes(a.name)) : enabledAdapters()).sort(
    (a, b) => (lastRun.get(a.name) ?? 0) - (lastRun.get(b.name) ?? 0),
  );
  for (const adapter of list) {
    const left = total - (Date.now() - startedMs);
    if (left < 15_000) {
      out.push(finishReport({ source: adapter.name, status: "failed", error: "skipped: out of time budget" }, Date.now(), []));
      continue;
    }
    out.push(await runSource(adapter, { ...opts, deadlineMs: Math.min(opts.deadlineMs ?? 240_000, left - 10_000) }));
  }
  return out;
}
