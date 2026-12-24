import "server-only";
import { getDb, usageCounters } from "@midar/db";
import { sql } from "drizzle-orm";

export const USAGE_KINDS = ["plan_open", "plan_swap", "plan_share", "plan_calendar"] as const;
export type UsageKind = (typeof USAGE_KINDS)[number];

export async function recordUsage(kind: UsageKind, subject: string, visitor: string, day: string): Promise<void> {
  await getDb()
    .insert(usageCounters)
    .values({ day, kind, subject, visitor })
    .onConflictDoNothing();
}

/** Keeps 400 days. Called from the daily ingest cron. */
export async function pruneUsage(): Promise<number> {
  const r = await getDb().execute(sql`delete from usage_counters where day < current_date - 400`);
  return r.rowCount ?? 0;
}

export async function usageTotals(): Promise<{
  today: { kind: string; n: number }[];
  last7: { kind: string; n: number }[];
  last30: { kind: string; n: number }[];
  byDay: { day: string; kind: string; n: number }[];
}> {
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
}
