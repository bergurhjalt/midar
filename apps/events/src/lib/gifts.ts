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

/** Own short line from the published seller, place and price. No copied description. */
export function giftLine(gift: Gift, lang: Lang): string {
  const price = formatPrice(gift.priceFrom, gift.priceTo, false, lang);
  return [gift.seller, gift.place, price].filter(Boolean).join(" · ");
}
