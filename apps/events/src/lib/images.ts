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
  if (row.origin !== "crest" && width > 0 && width < 600) return null;
  if (width > 0 && height > 0 && width / height > 2.5) return null;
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
  return {
    variants: [{ url, w: 960, h: 540 }],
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
