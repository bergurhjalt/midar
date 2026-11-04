import type { NextRequest } from "next/server";
import { cronGuard } from "@/server/cron";
import { sendAlerts } from "@/server/email/alerts";

/** Follow alerts: daily 09:00 UTC (vercel.json). Log provider only until a real one is connected. */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  const denied = cronGuard(req);
  if (denied) return denied;
  const report = await sendAlerts(new Date());
  return Response.json({ ok: true, ...report }, { headers: { "cache-control": "no-store" } });
}
