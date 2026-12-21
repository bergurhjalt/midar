import { parseGiftFeed, staticHighlights, type Gift } from "@/lib/gifts";

/**
 * A few gift highlights. Reads GEFAGJOF_FEED_URL when it is set.
 * A missing or failing feed falls back to the static highlights.
 * Images in the feed are ignored.
 */
export async function loadGiftHighlights(env: Record<string, string | undefined> = process.env): Promise<Gift[]> {
  const fallback = staticHighlights();
  const url = env.GEFAGJOF_FEED_URL?.trim();
  if (!url) return fallback;
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return fallback;
    const gifts = parseGiftFeed(await res.json());
    return gifts.length ? gifts : fallback;
  } catch {
    return fallback;
  }
}
