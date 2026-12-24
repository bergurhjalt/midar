import "server-only";
import { getDb, usageCounters } from "@midar/db";
import { sql } from "drizzle-orm";

export const USAGE_KINDS = ["plan_open", "plan_swap", "plan_share", "plan_calendar", "aurora_banner_view", "aurora_spot_click", "weather_line_view", "last_chance_view", "last_chance_click"] as const;
export type UsageKind = (typeof USAGE_KINDS)[number];

const EMPTY_TOTALS = { today: [], last7: [], last30: [], byDay: [] };

function errorText(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const cause = "cause" in error ? error.cause : undefined;
  const code = "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
  return [error.message, code, cause instanceof Error ? cause.message : cause ? String(cause) : "", cause && typeof cause === "object" && "code" in cause ? String((cause as { code?: unknown }).code ?? "") : ""].join(" ");
}

function missingTable(error: unknown): boolean {
  const text = errorText(error);
  return /usage_counters/i.test(text) && /does not exist|undefined_table|42P01/i.test(text);
}

/** Counting must not break a page or a cron when 0011_usage_counters has not been applied yet. */
function noteUsageFailure(where: string, error: unknown) {
  const reason = missingTable(error) ? "usage_counters is missing" : "usage counter write failed";
  console.error(`${where}: ${reason}`);
}

export async function recordUsage(kind: UsageKind, subject: string, visitor: string, day: string): Promise<void> {
  try {
    await getDb()
      .insert(usageCounters)
      .values({ day, kind, subject, visitor })
      .onConflictDoNothing();
  } catch (error) {
    noteUsageFailure("recordUsage", error);
  }
}

/** Keeps 400 days. Called from the daily ingest cron. */
export async function pruneUsage(): Promise<number> {
  try {
    const r = await getDb().execute(sql`delete from usage_counters where day < current_date - 400`);
    return r.rowCount ?? 0;
  } catch (error) {
    noteUsageFailure("pruneUsage", error);
    return 0;
  }
}

export async function usageTotals(): Promise<{
  today: { kind: string; n: number }[];
  last7: { kind: string; n: number }[];
  last30: { kind: string; n: number }[];
  byDay: { day: string; kind: string; n: number }[];
}> {
  try {
    const db = getDb();
    const count = async (since: string) => {
      const r = await db.execute<{ kind: string; n: number }>(sql`
        select kind, count(*)::int as n from usage_counters
        where day >= ${since}::date
        group by kind
        order by kind`);
      return r.rows;
    };
    const today = new Date().toISOString().slice(0, 10);
    const day7 = new Date(Date.now() - 6 * 86_400_000).toISOString().slice(0, 10);
    const day30 = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
    const byDay = await db.execute<{ day: string; kind: string; n: number }>(sql`
      select day::text as day, kind, count(*)::int as n from usage_counters
      where day >= ${day30}::date
      group by day, kind
      order by day desc, kind`);
    return { today: await count(today), last7: await count(day7), last30: await count(day30), byDay: byDay.rows };
  } catch (error) {
    noteUsageFailure("usageTotals", error);
    return EMPTY_TOTALS;
  }
}
