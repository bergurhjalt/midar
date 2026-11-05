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
};

export function pictureFrom(row: { variants?: unknown; width?: number | null; height?: number | null; dominant?: string | null } | null | undefined): Picture | null {
  if (!row) return null;
  const variants = Array.isArray(row.variants) ? (row.variants as ImageVariant[]).filter((v) => v && typeof v.url === "string" && v.w > 0) : [];
  if (variants.length === 0) return null;
  return { variants: [...variants].sort((a, b) => a.w - b.w), width: row.width ?? null, height: row.height ?? null, dominant: row.dominant ?? null };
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

export function imageProps(url: string): { src: string; unoptimized?: boolean } {
  try {
    return OPTIMIZED_HOSTS.has(new URL(url).hostname) ? { src: url } : { src: url, unoptimized: true };
  } catch {
    return { src: url, unoptimized: true };
  }
}
