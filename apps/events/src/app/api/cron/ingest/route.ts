import { timingSafeEqual } from "node:crypto";
import { runAll } from "@midar/ingest";
import type { NextRequest } from "next/server";

/**
 * Cron entry point: runs every adapter in sequence inside one time budget.
 * Vercel Cron calls it with `Authorization: Bearer $CRON_SECRET`; `?secret=` works for other schedulers.
 * `?source=tix.is` runs one adapter. Responds with the per-source reports.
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

  const only = req.nextUrl.searchParams.getAll("source").filter(Boolean);
  const reports = await runAll({ trigger: "cron", only: only.length ? only : undefined, totalDeadlineMs: 280_000 });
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
