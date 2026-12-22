import manifest from "../data/image-manifest.json";
import { creditLabel, sourceCredit, type Picture } from "./images";

type Entry = { v: number[][]; credit: string; w: number; h: number; avif?: boolean };
type Manifest = {
  images: Record<string, Entry>;
  slug: Record<string, string>;
  source: Record<string, string>;
  image: Record<string, string>;
  film: Record<string, string>;
  title: Record<string, string>;
  restaurant: Record<string, string>;
};

const data = manifest as unknown as Manifest;

function norm(value: string): string {
  return value.trim().toLocaleLowerCase("is").replace(/\s+/g, " ");
}

function urlKey(value: string): string {
  const trimmed = value.trim();
  try {
    const url = new URL(trimmed);
    url.hash = "";
    return url.toString().replace(/\/$/, "");
  } catch {
    return trimmed;
  }
}

function hit(map: Record<string, string>, value: string | null | undefined): string | null {
  if (!value) return null;
  return map[value] || map[urlKey(value)] || null;
}

/** A shipped /media picture. The database picture wins when it is present; this is the fallback. */
export function committedImage(keys: {
  slug?: string | null;
  title?: string | null;
  sourceUrl?: string | null;
  pageUrl?: string | null;
  imageUrl?: string | null;
  filmKey?: string | null;
}): Picture | null {
  const id = [
    hit(data.source, keys.sourceUrl),
    hit(data.source, keys.pageUrl),
    hit(data.image, keys.imageUrl),
    keys.filmKey ? data.film[keys.filmKey] : null,
    keys.slug ? data.slug[keys.slug] : null,
    keys.title ? data.title[norm(keys.title)] : null,
  ].find((item): item is string => Boolean(item)) ?? null;
  if (!id) return null;
  const entry = data.images[id];
  if (!entry) return null;
  // Stock photos from the old seed are not an event's picture (displayLicense refuses Unsplash too).
  if (/unsplash\.com/i.test(entry.credit)) return null;
  return {
    variants: entry.v.flatMap((pair) => {
      const w = pair[0] ?? 0;
      const h = pair[1] ?? 0;
      const webp = { url: `/media/${id}/${w}.webp`, w, h };
      return entry.avif ? [{ url: `/media/${id}/${w}.avif`, w, h }, webp] : [webp];
    }),
    width: entry.w,
    height: entry.h,
    dominant: null,
    sourceUrl: keys.imageUrl ?? keys.sourceUrl ?? null,
    origin: "source",
    license: entry.credit,
    credit: sourceCredit(entry.credit) ?? (creditLabel(entry.credit) || null),
    creditUrl: null,
    // The pipeline takes Commons photos only for buildings, so a Commons credit means the venue, not the event.
    fromVenue: /wikimedia commons/i.test(entry.credit),
  };
}

/** A shipped restaurant photo, keyed by the Dineout or Noona id. */
export function committedRestaurant(id: string | null | undefined): string | null {
  if (!id) return null;
  return data.restaurant[id] ?? null;
}
