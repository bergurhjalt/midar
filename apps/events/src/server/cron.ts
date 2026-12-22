import "server-only";
import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

/**
 * Vercel Cron sends `Authorization: Bearer $CRON_SECRET`, and only that header is accepted. A secret in
 * the query string (`?secret=`) ends up in access logs and browser history, so it is never read.
 */
export function cronAuthorized(req: Pick<NextRequest, "headers">): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  const m = /^Bearer\s+(.+)$/i.exec(header.trim());
  const given = m?.[1] ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** 503 when CRON_SECRET is unset, 401 when the caller is wrong, otherwise null. */
export function cronGuard(req: NextRequest): Response | null {
  if (!process.env.CRON_SECRET) return Response.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  if (!cronAuthorized(req)) return Response.json({ error: "unauthorized" }, { status: 401, headers: { "cache-control": "no-store" } });
  return null;
}
