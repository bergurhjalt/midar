import "server-only";
import { createHmac } from "node:crypto";
import { isProductionRuntime } from "@/lib/site-url";

/**
 * One server secret (APP_SECRET) signs email links and salts the visitor hash for popularity
 * signals. Required wherever the site runs as production (isProductionRuntime: a Vercel production
 * deployment, MIDAR_PRODUCTION_BUILD=1, or NODE_ENV=production outside a Vercel preview), so a
 * self-hosted next start can never sign with the public development value. Elsewhere a fixed
 * development value is used.
 */
export function appSecret(env: Record<string, string | undefined> = process.env): string {
  const s = env.APP_SECRET?.trim();
  if (s) return s;
  if (isProductionRuntime(env)) throw new Error("APP_SECRET is not set");
  return "midar-development-secret";
}

export function hmac(data: string): string {
  return createHmac("sha256", appSecret()).update(data).digest("base64url");
}
