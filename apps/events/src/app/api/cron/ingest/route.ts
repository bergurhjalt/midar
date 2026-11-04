import { timingSafeEqual } from "node:crypto";
import { resolveAdapter, runAll, runSource, type RunReport } from "@midar/ingest";
import type { NextRequest } from "next/server";

/**
 * Cron entry point. Vercel Cron calls it with `Authorization: Bearer $CRON_SECRET`; `?secret=` works for other schedulers.
 *
 * - `?source=tix` (or `tix.is`): runs that one adapter with the whole budget. vercel.json schedules one of these per source.
 * - no `source`: fallback, runs adapters longest-waiting first until the budget is spent.
 *
 * Responds with the per-source reports.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? req.nextUrl.searchParams.get("secret") ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET) return Response.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  if (!authorized(req)) return Response.json({ error: "unauthorized" }, { status: 401, headers: { "cache-control": "no-store" } });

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
