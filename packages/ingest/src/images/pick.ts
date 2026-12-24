/**
 * Choosing an event's own published picture. A venue photo, a site logo, a share placeholder,
 * or a picture reused by many different events of the same source is not the event's image.
 */

/** File names that mean "the site's generic picture", whatever page they came from. */
export const GENERIC_IMAGE = /logo|placeholder|fallback|default[-_]?(og|share|image)|favicon|sprite|facebook[-_]?share|social[-_]?(image|share)|og[-_]?image|opengraph|share[-_]?(image|grunnur)|grunnur|sitelogo|site-icon|mnlogo|g-crown|1x1|pixel\.gif|spacer/i;

/** Same URL or same bytes on this many different titles is treated as generic. Repeats of one title are one work. */
export const SHARED_EVENT_LIMIT = 3;

export function isGenericImageUrl(url: string | null | undefined): boolean {
  if (!url) return true;
  if (/^data:/i.test(url)) return true;
  try {
    const path = new URL(url, "https://example.invalid").pathname;
    return GENERIC_IMAGE.test(path) || GENERIC_IMAGE.test(url);
  } catch {
    return GENERIC_IMAGE.test(url);
  }
}

export function isSharedAcrossEvents(distinctEvents: number): boolean {
  return distinctEvents >= SHARED_EVENT_LIMIT;
}

function absUrl(value: string, base: string): string | undefined {
  try {
    return new URL(value.replace(/&amp;/g, "&").trim(), base).toString();
  } catch {
    return undefined;
  }
}

function jsonLdImage(raw: string): string | undefined {
  try {
    const data = JSON.parse(raw) as unknown;
    const nodes = Array.isArray(data) ? data : [data];
    for (const node of nodes) {
      const found = imageField(node);
      if (found) return found;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function imageField(node: unknown): string | undefined {
  if (!node || typeof node !== "object") return undefined;
  const record = node as { image?: unknown; "@graph"?: unknown };
  const image = record.image;
  if (typeof image === "string") return image;
  if (Array.isArray(image)) {
    const first = image.find((item) => typeof item === "string" || (item && typeof item === "object" && "url" in item));
    if (typeof first === "string") return first;
    if (first && typeof first === "object" && "url" in first && typeof first.url === "string") return first.url;
  }
  if (image && typeof image === "object" && "url" in image && typeof image.url === "string") return image.url;
  if (Array.isArray(record["@graph"])) {
    for (const child of record["@graph"]) {
      const found = imageField(child);
      if (found) return found;
    }
  }
  return undefined;
}

/**
 * Candidate image URLs from an event page, in preference order: og:image, twitter:image,
 * JSON-LD image, then a large image in the main content. Generic URLs are dropped.
 */
export function pageImageCandidates(html: string, pageUrl: string): string[] {
  const pick = (re: RegExp) => {
    const m = re.exec(html);
    return m?.[1] || m?.[2];
  };
  const out: string[] = [];
  const push = (value: string | undefined) => {
    if (!value) return;
    const abs = absUrl(value, pageUrl);
    if (!abs || isGenericImageUrl(abs) || out.includes(abs)) return;
    out.push(abs);
  };
  push(pick(/<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i));
  push(pick(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image(?::secure_url)?["']/i));
  push(pick(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i));
  for (const block of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    push(jsonLdImage(block[1] ?? ""));
  }
  const main = /<main\b[\s\S]*?<\/main>/i.exec(html)?.[0] ?? html;
  for (const tag of main.matchAll(/<img\b[^>]*>/gi)) {
    const src = /(?:data-src|src)=["']([^"']+)["']/i.exec(tag[0])?.[1];
    const width = Number(/width=["'](\d+)/i.exec(tag[0])?.[1] ?? 0);
    if (src && (width === 0 || width >= 240)) push(src);
  }
  for (const bg of html.matchAll(/background-image:\s*url\((['"]?)([^'")]+)\1\)/gi)) {
    push(bg[2]);
  }
  return out;
}

/** Prefer a larger cinema poster when the listing only published a 400 px file. */
export function largerPosterUrl(url: string): string {
  return url.replace(/\/assets\/uploads\/movies\/400\//, "/assets/uploads/movies/600/");
}

/** Visit calendar thumbnails: the list uses /xs/, the large file is /lg/. */
export function largerVisitImage(url: string): string {
  return url.replace("/images/xs/", "/images/lg/").replace("/calendar/images/xs/", "/calendar/images/lg/");
}
