import type { NextRequest } from "next/server";
import { cronGuard } from "@/server/cron";
import { sendDigest } from "@/server/email/digest";

/**
 * "Helgin": Thursday 10:00 UTC (vercel.json). Sends through the configured EmailProvider, which is
 * the log provider until a real one is connected, so this writes to email_log and sends nothing.
 * Reruns in the same week are no-ops (dedupe key per weekend and contact).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  const denied = cronGuard(req);
  if (denied) return denied;
  const report = await sendDigest(new Date());
  return Response.json({ ok: true, ...report }, { headers: { "cache-control": "no-store" } });
}
