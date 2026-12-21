import snapshot from "../data/gifts.json";
import { formatPrice } from "./format";
import type { Lang } from "./i18n";

export type Gift = {
  id: string;
  name: string;
  seller: string | null;
  place: string | null;
  priceFrom: number | null;
  priceTo: number | null;
  url: string;
};

export const giftSnapshot = snapshot as { extracted: string; source: string; items: Gift[] };

const HIGHLIGHT_LIMIT = 6;

/** Own short line from the published seller, place and price. No copied description. */
export function giftLine(gift: Gift, lang: Lang): string {
  const price = formatPrice(gift.priceFrom, gift.priceTo, false, lang);
  return [gift.seller, gift.place, price].filter(Boolean).join(" · ");
}

function positive(value: unknown): number | null {
  return typeof value === "number" && value > 0 ? value : null;
}

function giftFromFeed(row: unknown): Gift | null {
  if (!row || typeof row !== "object") return null;
  const item = row as Record<string, unknown>;
  const name = typeof item.name === "string" ? item.name.trim() : "";
  const url = typeof item.url === "string" ? item.url.trim() : "";
  if (!name || !url.startsWith("https://")) return null;
  const id = typeof item.id === "string" && item.id.trim() ? item.id.trim() : url;
  return {
    id,
    name,
    seller: typeof item.seller === "string" && item.seller.trim() ? item.seller.trim() : null,
    place: typeof item.place === "string" && item.place.trim() ? item.place.trim() : null,
    priceFrom: positive(item.priceFrom),
    priceTo: positive(item.priceTo),
    url,
  };
}

/** Accepts `{ items: [...] }` or a bare array. Drops rows without a name and an https URL. */
export function parseGiftFeed(data: unknown): Gift[] {
  const rows = Array.isArray(data) ? data : data && typeof data === "object" && Array.isArray((data as { items?: unknown }).items) ? (data as { items: unknown[] }).items : [];
  const gifts: Gift[] = [];
  for (const row of rows) {
    const gift = giftFromFeed(row);
    if (gift) gifts.push(gift);
    if (gifts.length === HIGHLIGHT_LIMIT) break;
  }
  return gifts;
}

export function staticHighlights(): Gift[] {
  return giftSnapshot.items.slice(0, HIGHLIGHT_LIMIT);
}
