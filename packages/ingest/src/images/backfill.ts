import { getDb, images, type Database } from "@midar/db";
import { eq, sql } from "drizzle-orm";
import { enrichImages, eventsAwaitingImage, type ImageReport } from "./pipeline";

/** Events tried in one cron invocation. */
export const IMAGE_CRON_BATCH = 20;
/** Stop starting new downloads this long before the function limit. */
export const IMAGE_CRON_BUDGET_MS = 240_000;
/** After the backfill, the same route stays quiet until this much time has passed. */
export const IMAGE_WEEKLY_MS = 7 * 24 * 60 * 60 * 1000;
/** Progress row. Not an event picture: origin none, and no event points at it. */
export const IMAGE_BACKFILL_KEY = "cron:image-backfill";

export type BackfillPhase = "backfill" | "idle" | "refresh";

export type BackfillState = {
  v: 1;
  phase: BackfillPhase;
  resetAt: string | null;
  finishedAt: string | null;
  lastWeeklyAt: string | null;
  runningUntil: string | null;
  remaining: number;
  checked: number;
  stored: number;
  failed: number;
};

export type BackfillReport = {
  ok: true;
  skipped: string | null;
  phase: BackfillPhase;
  batch: number;
  remaining: number;
  invocationsLeft: number;
  report: ImageReport | null;
};

export function invocationsFor(remaining: number, batch = IMAGE_CRON_BATCH): number {
  if (remaining <= 0) return 0;
  return Math.ceil(remaining / batch);
}

export function weeklyRefreshDue(lastWeeklyAt: string | null, now = Date.now()): boolean {
  if (!lastWeeklyAt) return true;
  const then = Date.parse(lastWeeklyAt);
  if (!Number.isFinite(then)) return true;
  return now - then >= IMAGE_WEEKLY_MS;
}

export function emptyBackfillState(): BackfillState {
  return {
    v: 1,
    phase: "backfill",
    resetAt: null,
    finishedAt: null,
    lastWeeklyAt: null,
    runningUntil: null,
    remaining: 0,
    checked: 0,
    stored: 0,
    failed: 0,
  };
}

export function parseBackfillState(raw: string | null | undefined): BackfillState {
  if (!raw) return emptyBackfillState();
  try {
    const parsed = JSON.parse(raw) as Partial<BackfillState>;
    if (parsed?.v !== 1) return emptyBackfillState();
    return { ...emptyBackfillState(), ...parsed, v: 1 };
  } catch {
    return emptyBackfillState();
  }
}

async function readState(db: Database): Promise<BackfillState> {
  const rows = await db.select({ error: images.error }).from(images).where(eq(images.sourceUrl, IMAGE_BACKFILL_KEY)).limit(1);
  return parseBackfillState(rows[0]?.error);
}

async function writeState(db: Database, state: BackfillState): Promise<void> {
  const error = JSON.stringify(state);
  await db
    .insert(images)
    .values({
      sourceUrl: IMAGE_BACKFILL_KEY,
      origin: "none",
      status: "ok",
      attempts: 0,
      error,
      fetchedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: images.sourceUrl,
      set: { error, fetchedAt: new Date(), status: "ok", origin: "none" },
    });
}

/**
 * One production batch. Clears old "tried" markers once, then keeps them so the next run continues.
 * When nothing is left to try, it records the finish and later calls return without contacting hosts
 * until the weekly refresh is due.
 */
export async function runImageBackfill(
  db?: Database,
  opts: { now?: number; deadline?: number; log?: (m: string) => void } = {},
): Promise<BackfillReport> {
  db ??= getDb();
  const log = opts.log ?? (() => {});
  const now = opts.now ?? Date.now();
  const deadline = opts.deadline ?? now + IMAGE_CRON_BUDGET_MS;
  let state = await readState(db);

  if (state.runningUntil && Date.parse(state.runningUntil) > now) {
    return { ok: true, skipped: "another image batch is still running", phase: state.phase, batch: IMAGE_CRON_BATCH, remaining: state.remaining, invocationsLeft: invocationsFor(state.remaining), report: null };
  }

  if (!state.resetAt) {
    // Older passes marked events tried under stricter rules. Give each upcoming event one new try.
    await db.execute(sql`delete from images where origin = 'none' and source_url like 'event:%'`);
    state = { ...state, resetAt: new Date(now).toISOString(), phase: "backfill", finishedAt: null };
  }

  let remaining = await eventsAwaitingImage(db);
  if (remaining === 0 && state.phase !== "refresh") {
    const finishedAt = state.finishedAt ?? new Date(now).toISOString();
    const lastWeeklyAt = state.lastWeeklyAt ?? finishedAt;
    if (!weeklyRefreshDue(lastWeeklyAt, now)) {
      state = { ...state, phase: "idle", finishedAt, lastWeeklyAt, remaining: 0, runningUntil: null };
      await writeState(db, state);
      log("images: backfill complete, waiting for the weekly refresh");
      return { ok: true, skipped: "backfill complete", phase: "idle", batch: IMAGE_CRON_BATCH, remaining: 0, invocationsLeft: 0, report: null };
    }
    await db.execute(sql`delete from images where origin = 'none' and source_url like 'event:%'`);
    state = { ...state, phase: "refresh", lastWeeklyAt: new Date(now).toISOString(), finishedAt: null };
    remaining = await eventsAwaitingImage(db);
    if (remaining === 0) {
      state = { ...state, phase: "idle", finishedAt: new Date(now).toISOString(), remaining: 0, runningUntil: null };
      await writeState(db, state);
      return { ok: true, skipped: "weekly refresh found nothing to try", phase: "idle", batch: IMAGE_CRON_BATCH, remaining: 0, invocationsLeft: 0, report: null };
    }
  }

  state = { ...state, phase: state.phase === "refresh" ? "refresh" : "backfill", remaining, runningUntil: new Date(now + 5 * 60_000).toISOString() };
  await writeState(db, state);

  const report = await enrichImages(db, {
    limit: IMAGE_CRON_BATCH,
    deadline,
    keepTried: true,
    eventsOnly: true,
    log,
  });
  // Match cards need crests. A small crest slice rides along when the event batch left time.
  if (!report.skipped && Date.now() < deadline - 15_000) {
    const crests = await enrichImages(db, { limit: 10, deadline, keepTried: true, crestsOnly: true, log });
    report.crests += crests.crests;
    report.failed += crests.failed;
  }

  remaining = await eventsAwaitingImage(db);
  const stored = report.fromFeed + report.fromOg;
  state = {
    ...state,
    remaining,
    checked: state.checked + report.checked,
    stored: state.stored + stored,
    failed: state.failed + report.failed,
    runningUntil: null,
    phase: remaining === 0 ? "idle" : state.phase,
    finishedAt: remaining === 0 ? new Date().toISOString() : null,
    lastWeeklyAt: remaining === 0 ? (state.phase === "refresh" ? state.lastWeeklyAt : new Date().toISOString()) : state.lastWeeklyAt,
  };
  if (remaining === 0 && !state.lastWeeklyAt) state.lastWeeklyAt = state.finishedAt;
  await writeState(db, state);

  return {
    ok: true,
    skipped: report.skipped,
    phase: state.phase,
    batch: IMAGE_CRON_BATCH,
    remaining,
    invocationsLeft: invocationsFor(remaining),
    report,
  };
}
