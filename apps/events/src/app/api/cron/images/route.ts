import { runImageBackfill } from "@midar/ingest";
import type { NextRequest } from "next/server";
import { cronGuard } from "@/server/cron";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Production image backfill. Vercel Cron calls this with `Authorization: Bearer $CRON_SECRET`.
 * Each invocation tries up to 20 upcoming events, honours robots.txt, and keeps at most two
 * requests in flight per host with 500 ms between them. Logos, venue photos and pictures reused
 * across different titles are rejected. Progress is stored so the next run continues. When every
 * candidate has been tried, later calls return without contacting hosts until the weekly refresh.
 *
 * Preview deployments share the production database, so this route writes only when VERCEL_ENV is
 * production. A laptop pass remains `pnpm ingest -- images`.
 */
export async function GET(req: NextRequest) {
  const denied = cronGuard(req);
  if (denied) return denied;
  if (process.env.VERCEL && process.env.VERCEL_ENV !== "production") {
    return Response.json(
      { ok: true, skipped: "image backfill runs on production only" },
      { headers: { "cache-control": "no-store" } },
    );
  }
  const result = await runImageBackfill(undefined, { deadline: Date.now() + 240_000 });
  return Response.json(result, { headers: { "cache-control": "no-store" } });
}
