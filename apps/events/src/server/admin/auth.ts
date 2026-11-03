import { timingSafeEqual } from "node:crypto";

/**
 * Shared by the proxy (front of the request) and by every server action (defence in depth).
 * No next/headers import here so the proxy can use it.
 */

export function adminConfigured(): boolean {
  return Boolean(process.env.ADMIN_USER && process.env.ADMIN_PASSWORD);
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** True when the Authorization header carries the configured basic-auth credentials. */
export function checkBasicAuth(header: string | null): boolean {
  const user = process.env.ADMIN_USER;
  const pass = process.env.ADMIN_PASSWORD;
  if (!user || !pass || !header) return false;
  const [scheme, encoded] = header.split(" ");
  if (scheme !== "Basic" || !encoded) return false;
  const decoded = Buffer.from(encoded, "base64").toString("utf8");
  const i = decoded.indexOf(":");
  if (i <= 0) return false;
  return safeEqual(decoded.slice(0, i), user) && safeEqual(decoded.slice(i + 1), pass);
}

export const UNAUTHORIZED_HEADERS = {
  "www-authenticate": 'Basic realm="midar admin", charset="UTF-8"',
  "cache-control": "no-store",
};
