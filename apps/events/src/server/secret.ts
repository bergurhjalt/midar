import "server-only";
import { createHmac } from "node:crypto";

/**
 * One server secret (APP_SECRET) signs email links and salts the visitor hash for popularity
 * signals. Required on a Vercel production deployment; elsewhere a fixed development value is used.
 */
export function appSecret(): string {
  const s = process.env.APP_SECRET?.trim();
  if (s) return s;
  if (process.env.VERCEL_ENV === "production") throw new Error("APP_SECRET is not set");
  return "midar-development-secret";
}

export function hmac(data: string): string {
  return createHmac("sha256", appSecret()).update(data).digest("base64url");
}
