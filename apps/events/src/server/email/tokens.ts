import "server-only";
import { timingSafeEqual } from "node:crypto";
import { hmac } from "../secret";

/**
 * Signed links instead of passwords. A token is base64url(JSON payload) + "." + HMAC; nothing is
 * stored, so a leaked database does not leak working links, and changing APP_SECRET revokes all.
 *   confirm-digest  turns on the weekend digest (7 days)
 *   confirm-follow  turns on one follow, x = follow id (7 days)
 *   manage          the subscription page for this address (no expiry; it is in every email)
 */
export type TokenAction = "confirm-digest" | "confirm-follow" | "manage";
export type TokenPayload = { c: string; a: TokenAction; x?: string; e?: number };

const WEEK = 7 * 86_400;

export function signToken(p: Omit<TokenPayload, "e">, now = Date.now()): string {
  const payload: TokenPayload = p.a === "manage" ? p : { ...p, e: Math.floor(now / 1000) + WEEK };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${hmac(body)}`;
}

export function verifyToken(token: string | undefined | null, now = Date.now()): TokenPayload | null {
  if (!token || token.length > 600) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const want = Buffer.from(hmac(body));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as TokenPayload;
    if (typeof p.c !== "string" || !p.a) return null;
    if (p.e && p.e * 1000 < now) return null;
    return p;
  } catch {
    return null;
  }
}
