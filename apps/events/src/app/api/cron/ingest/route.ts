import { resolveAdapter, runAll, runSource, type RunReport } from "@midar/ingest";
import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { cronGuard } from "@/server/cron";
import { pruneSignals } from "@/server/signals";
import { pruneUsage } from "@/server/usage";

/**
 * Cron entry point. Vercel Cron calls it with `Authorization: Bearer $CRON_SECRET`; other schedulers must send the same header (no `?secret=`).
 *
 * - `?source=tix` (or `tix.is`): runs that one adapter with the whole budget. vercel.json schedules one of these per source.
 * - no `source`: fallback, runs adapters longest-waiting first until the budget is spent.
 *
 * Responds with the per-source reports.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  const denied = cronGuard(req);
  if (denied) return denied;

  const asked = req.nextUrl.searchParams.getAll("source").filter(Boolean);
  let reports: RunReport[];
  if (asked.length) {
    const adapters = asked.map((s) => ({ s, a: resolveAdapter(s) }));
    const unknown = adapters.filter((x) => !x.a).map((x) => x.s);
    if (unknown.length) return Response.json({ error: `unknown source: ${unknown.join(", ")}` }, { status: 400, headers: { "cache-control": "no-store" } });
    const names = [...new Set(adapters.map((x) => x.a!.name))];
    reports =
      names.length === 1
        ? [await runSource(names[0]!, { trigger: "cron", deadlineMs: 270_000 })]
        : await runAll({ trigger: "cron", only: names, totalDeadlineMs: 280_000 });
  } else {
    reports = await runAll({ trigger: "cron", totalDeadlineMs: 280_000 });
  }
  // Cached pages (revalidate windows, ISR) show the new listings now instead of after their window.
  if (ingestChanged(reports)) revalidatePath("/", "layout");
  // Housekeeping that rides along with ingest: popularity signals older than 30 days.
  await pruneSignals().catch(() => 0);
  await pruneUsage().catch(() => 0);
  const failed = reports.filter((r) => r.status === "failed").length;
  return Response.json(
    {
      ok: failed === 0,
      ranAt: new Date().toISOString(),
      sources: reports.map((r) => ({ ...r, log: r.log.slice(-20) })),
    },
    { status: failed === reports.length && reports.length > 0 ? 500 : 200, headers: { "cache-control": "no-store" } },
  );
}

/** True when a run created, updated, cancelled or merged anything, so cached pages are stale. */
function ingestChanged(reports: Pick<RunReport, "created" | "updated" | "cancelled" | "merged">[]): boolean {
  return reports.reduce((n, r) => n + r.created + r.updated + r.cancelled + r.merged, 0) > 0;
}
