import { isProductionRuntime } from "./site-url";

/**
 * An outside URL we may put in an href or src: parsed with new URL and only https: (http: as well
 * outside production). A javascript:, data: or malformed value from a partner response or a source
 * becomes null, so it is never rendered.
 */
export function safeExternalUrl(value: unknown, env: Record<string, string | undefined> = process.env): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (url.protocol === "https:") return url.toString();
  if (url.protocol === "http:" && !isProductionRuntime(env)) return url.toString();
  return null;
}

/**
 * A link from a source or a snapshot that we render as an href: parsed with new URL and only http: or
 * https:. Many venue and lodging sites still answer only on http, so those stay; javascript:, data:
 * and malformed values become null.
 */
export function safeLinkHref(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}
