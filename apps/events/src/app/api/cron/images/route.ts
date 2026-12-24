import type { NextRequest } from "next/server";
import { cronGuard } from "@/server/cron";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Image downloads and source rechecks run from `pnpm ingest -- images`, a batched CLI script.
 * This route stays scheduled so a deploy does not 404 the old cron path, and it does no fetching.
 */
export async function GET(req: NextRequest) {
  const denied = cronGuard(req);
  if (denied) return denied;
  return Response.json(
    { ok: true, skipped: "image fetch runs from pnpm ingest -- images, not from this function" },
    { headers: { "cache-control": "no-store" } },
  );
}
