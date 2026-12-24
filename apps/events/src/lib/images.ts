import { safeLinkHref } from "./safe-url";
import type { ImageVariant } from "@midar/db";
import { GENERIC_RESTAURANT_IMAGES } from "./generic-restaurant-images";

/**
 * Stored pictures (images table): resized WebP variants with known width, height and dominant
 * colour, served from Vercel Blob or /media in development. Cards use <img srcset> straight from
 * them: the sizes already exist, so next/image would only add a hop. The original source URL is
 * never used on the site (no hotlinking); a row without a stored picture draws the generated poster.
 */
export type Picture = {
  variants: ImageVariant[];
  width: number | null;
  height: number | null;
  dominant: string | null;
  sourceUrl: string | null;
  origin: string | null;
  license: string | null;
  credit: string | null;
  creditUrl: string | null;
  /** True when the picture is the venue, not the event itself. */
  fromVenue?: boolean;
};

type PictureRow = {
  variants?: unknown;
  width?: number | null;
  height?: number | null;
  dominant?: string | null;
  sourceUrl?: string | null;
  source_url?: string | null;
  origin?: string | null;
  credit?: string | null;
  creditUrl?: string | null;
  credit_url?: string | null;
};

const SHOWABLE = new Set(["wikimedia", "source", "og", "venue", "venue-og", "crest", "restaurant", "cinema"]);

/** A picture may be shown when the source published it, or Commons recorded a licence. Unsplash stays out. */
export function displayLicense(row: PictureRow): string | null {
  const source = row.sourceUrl ?? row.source_url ?? "";
  if (/unsplash\.com/i.test(source)) return null;
  const credit = row.credit ?? "";
  const creditUrl = row.creditUrl ?? row.credit_url ?? "";
  if (row.origin === "wikimedia" && (credit || creditUrl)) {
    if (/wikimedia commons/i.test(credit)) return credit;
    return credit ? `Wikimedia Commons, ${credit}` : "Wikimedia Commons";
  }
  if (row.origin && SHOWABLE.has(row.origin)) {
    if (credit) return credit;
    try {
      return new URL(source).hostname.replace(/^www\./, "");
    } catch {
      return null;
    }
  }
  return null;
}

const CREDIT_BY_HOST: Record<string, string> = {
  "images.markus.live": "Sambíóin",
  "cdn.taposapp.com": "Smárabíó",
  "laugarasbio.is": "Laugarásbíó",
  "hvirfill.reykjavik.is": "Hvirfill",
  "cdn.tixly.com": "Tix",
  "tix-prod-cdn.s3.eu-west-1.amazonaws.com": "Tix",
  "www.graenihatturinn.is": "Græni hatturinn",
  "graenihatturinn.is": "Græni hatturinn",
};

function creditHost(value: string): string {
  const trimmed = value.trim();
  try {
    if (trimmed.includes("://")) return new URL(trimmed).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    /* a credit line, not a URL */
  }
  return trimmed.replace(/^www\./, "").toLowerCase();
}

/** A CDN host is not the credit. "images.markus.live" becomes "Sambíóin". */
export function sourceCredit(value: string | null | undefined): string | null {
  if (!value) return null;
  const host = creditHost(value);
  if (host.endsWith(".blob.vercel-storage.com") || host.endsWith(".cloudinary.com")) return null;
  if (CREDIT_BY_HOST[host]) return CREDIT_BY_HOST[host];
  if (host.includes(".") && !trimmedHasWords(value)) return null;
  return value;
}

function trimmedHasWords(value: string): boolean {
  return /[^\s.]+\s+[^\s.]+/.test(value) || !value.includes(".");
}

/** A file we stored: shipped with the site, or written to our Blob store. Not a hotlink. */
function storedFile(url: string): boolean {
  if (url.startsWith("/media/") || url.startsWith("/restaurant-photos/") || url.startsWith("/venue-photos/")) return true;
  try {
    return new URL(url).hostname.endsWith(".blob.vercel-storage.com");
  } catch {
    return false;
  }
}

export function pictureFrom(row: PictureRow | null | undefined): Picture | null {
  if (!row) return null;
  const license = displayLicense(row);
  if (!license) return null;
  const width = row.width ?? 0;
  const height = row.height ?? 0;
  const venueOrigin = row.origin === "venue" || row.origin === "venue-og" || row.origin === "wikimedia";
  const minSide = row.origin === "crest" ? 48 : venueOrigin ? 600 : 200;
  if (width > 0 && width < minSide) return null;
  if (height > 0 && height < minSide && row.origin !== "crest") return null;
  const maxRatio = venueOrigin ? 2.5 : 4;
  if (width > 0 && height > 0 && width / height > maxRatio) return null;
  const variants = Array.isArray(row.variants) ? (row.variants as ImageVariant[]).filter((v) => v && typeof v.url === "string" && v.w > 0 && storedFile(v.url)) : [];
  if (variants.length === 0) return null;
  return {
    variants: [...variants].sort((a, b) => a.w - b.w),
    width: row.width ?? null,
    height: row.height ?? null,
    dominant: row.dominant ?? null,
    sourceUrl: row.sourceUrl ?? row.source_url ?? null,
    origin: row.origin ?? null,
    license,
    credit: sourceCredit(row.credit) ?? sourceCredit(license),
    creditUrl: safeLinkHref(row.creditUrl ?? row.credit_url),
  };
}

/** src, srcSet and intrinsic size for an <img>. `targetWidth` picks the default src. */
export function imgAttrs(p: Picture, targetWidth = 480): { src: string; srcSet: string; width: number; height: number } {
  const def = p.variants.find((v) => v.w >= targetWidth) ?? p.variants.at(-1)!;
  return {
    src: def.url,
    srcSet: p.variants.map((v) => `${v.url} ${v.w}w`).join(", "),
    width: def.w,
    height: def.h,
  };
}

/** The credit to print under or on a picture: the named source, else the licence line or the host. */
export function pictureCredit(p: Pick<Picture, "credit" | "license"> | null | undefined): string | null {
  if (!p) return null;
  const credit = p.credit?.trim();
  // Some sources store the picture URL as its credit: show the source's name or host, never a raw URL.
  if (credit) return /^https?:\/\//i.test(credit) ? sourceCredit(credit) ?? (creditLabel(credit) || null) : credit;
  return creditLabel(p.license) || null;
}

/** Wider than tall: a 16:9 still, not a 2:3 poster. Such a picture is shown whole (object-contain) in a poster frame. */
export function isLandscape(p: Pick<Picture, "width" | "height"> | null | undefined): boolean {
  return Boolean(p?.width && p.height && p.width > p.height);
}

/** Origins the pipeline uses for a building, not for an event. */
export const VENUE_ORIGINS = new Set(["venue", "venue-og", "wikimedia"]);

/**
 * A picture that stands on two or more different works in one list is the venue's or the series'
 * picture (a hall's og:image on every event page), not any one event's own. Those cards get the
 * designed poster instead: the picture is marked fromVenue, which every card already respects.
 */
export function markSharedPictures<T extends { title: string; picture: Picture | null }>(items: T[], keyOf: (item: T) => string = (item) => item.title.trim().toLowerCase()): T[] {
  const works = new Map<string, Set<string>>();
  for (const item of items) {
    const url = item.picture && !item.picture.fromVenue ? item.picture.variants.at(-1)?.url : undefined;
    if (!url) continue;
    const set = works.get(url) ?? new Set<string>();
    set.add(keyOf(item));
    works.set(url, set);
  }
  return items.map((item) => {
    const url = item.picture && !item.picture.fromVenue ? item.picture.variants.at(-1)?.url : undefined;
    return url && (works.get(url)?.size ?? 0) > 1 ? { ...item, picture: { ...item.picture!, fromVenue: true } } : item;
  });
}

/** The largest stored variant's URL, for Open Graph images and JSON-LD. */
export const largestUrl = (p: Picture | null | undefined): string | undefined => p?.variants.at(-1)?.url;

/** Hosts listed in next.config `images.remotePatterns`; only the admin still renders remote URLs through next/image. */
export const OPTIMIZED_HOSTS = new Set([
  "images.unsplash.com",
  "cdn.tixly.com",
  "tix-prod-cdn.s3.eu-west-1.amazonaws.com",
  "images.ctfassets.net",
  "hvirfill.reykjavik.is",
  "menning.kopavogur.is",
  "nordichouse.is",
  "icelandairwaves.is",
  "web.iceland.mycloudcinema.com",
  "images.markus.live",
  "cdn.taposapp.com",
  "laugarasbio.is",
  "www.graenihatturinn.is",
]);

/** Remote URLs are not shown. A picture has to be stored under /media or /restaurant-photos first. */
export function publishedPicture(_url: string | null | undefined, _credit?: string | null): Picture | null {
  return null;
}

/** A file we ship with the site, such as a restaurant share image. */
export function filePicture(url: string | null | undefined, credit: string): Picture | null {
  if (!url?.startsWith("/") || /logo|placeholder|default|sprite|banner/i.test(url)) return null;
  const file = url.split("/").pop() ?? "";
  if (GENERIC_RESTAURANT_IMAGES.has(file)) return null;
  // Every shipped restaurant photo has a 480 px copy (scripts/add-committed-widths.mjs), so a phone card loads that one.
  const small = url.startsWith("/restaurant-photos/") && !url.slice("/restaurant-photos/".length).includes("/") ? [{ url: `/restaurant-photos/480/${file}`, w: 480, h: 270 }] : [];
  return {
    variants: [...small, { url, w: 960, h: 540 }],
    width: 960,
    height: 540,
    dominant: null,
    sourceUrl: url,
    origin: "restaurant",
    license: credit,
    credit,
    creditUrl: null,
  };
}

export function imageProps(url: string): { src: string; unoptimized?: boolean } {
  try {
    return OPTIMIZED_HOSTS.has(new URL(url).hostname) ? { src: url } : { src: url, unoptimized: true };
  } catch {
    return { src: url, unoptimized: true };
  }
}

/** A credit for display: a stored URL becomes its host ("images.markus.live"), so a card never shows a raw link. */
export function creditLabel(credit: string | null | undefined): string {
  const text = credit?.trim() ?? "";
  if (!/^https?:\/\//i.test(text)) return text;
  try {
    return new URL(text.split(/\s/)[0]!).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
