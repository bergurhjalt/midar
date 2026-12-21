import type { ImageVariant } from "@midar/db";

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

export function pictureFrom(row: PictureRow | null | undefined): Picture | null {
  if (!row) return null;
  const license = displayLicense(row);
  if (!license) return null;
  const variants = Array.isArray(row.variants) ? (row.variants as ImageVariant[]).filter((v) => v && typeof v.url === "string" && v.w > 0) : [];
  if (variants.length === 0) return null;
  return {
    variants: [...variants].sort((a, b) => a.w - b.w),
    width: row.width ?? null,
    height: row.height ?? null,
    dominant: row.dominant ?? null,
    sourceUrl: row.sourceUrl ?? row.source_url ?? null,
    origin: row.origin ?? null,
    license,
    credit: row.credit ?? null,
    creditUrl: row.creditUrl ?? row.credit_url ?? null,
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

/** A picture the source published, served through next/image. Unsplash is never shown. */
export function publishedPicture(url: string | null | undefined, credit?: string | null): Picture | null {
  if (!url?.startsWith("https://") || /unsplash\.com/i.test(url)) return null;
  let host = "source";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
  return {
    variants: [{ url, w: 960, h: 540 }],
    width: 960,
    height: 540,
    dominant: null,
    sourceUrl: url,
    origin: "source",
    license: credit || host,
    credit: credit || host,
    creditUrl: url,
  };
}

export function imageProps(url: string): { src: string; unoptimized?: boolean } {
  try {
    return OPTIMIZED_HOSTS.has(new URL(url).hostname) ? { src: url } : { src: url, unoptimized: true };
  } catch {
    return { src: url, unoptimized: true };
  }
}
