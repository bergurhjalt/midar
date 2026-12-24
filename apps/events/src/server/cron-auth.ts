import { timingSafeEqual } from "node:crypto";

/**
 * Vercel Cron sends `Authorization: Bearer $CRON_SECRET`, and only that header is accepted. A secret in
 * the query string (`?secret=`) ends up in access logs and browser history, so it is never read.
 */
export function cronAuthorized(req: { headers: { get(name: string): string | null } }, secret = process.env.CRON_SECRET): boolean {
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  const m = /^Bearer\s+(.+)$/i.exec(header.trim());
  const given = m?.[1] ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** 503 when CRON_SECRET is unset, 401 when the caller is wrong, otherwise null. The 503 names no secret. */
export function cronGuard(req: { headers: { get(name: string): string | null } }, secret = process.env.CRON_SECRET): Response | null {
  if (!secret) return Response.json({ error: "unavailable" }, { status: 503, headers: { "cache-control": "no-store" } });
  if (!cronAuthorized(req, secret)) return Response.json({ error: "unauthorized" }, { status: 401, headers: { "cache-control": "no-store" } });
  return null;
}
