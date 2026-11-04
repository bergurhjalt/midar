import { getAdapter } from "@midar/ingest";
import { formatPrice } from "./format";
import { formatLongDay, formatTime, isAllDay } from "./time";

/**
 * Our own one-line summary, written from structured facts only. Used for events whose only
 * description would have come from an editorial source (see INGEST.md, "Content rights").
 */
export function factSummary(input: {
  categoryName?: string | null;
  startsAt?: Date | null;
  occurrenceCount: number;
  venueName?: string | null;
  city?: string | null;
  priceMin?: number | null;
  priceMax?: number | null;
  isFree?: boolean;
}): string {
  const parts: string[] = [];
  if (input.categoryName) parts.push(input.categoryName);
  if (input.startsAt) {
    const day = formatLongDay(input.startsAt);
    const when = isAllDay(input.startsAt) ? day : `${day} kl. ${formatTime(input.startsAt)}`;
    parts.push(input.occurrenceCount > 1 ? `${when} og ${input.occurrenceCount - 1} fleiri dagsetningar` : when);
  }
  const place = [input.venueName, input.city].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(", ");
  if (place) parts.push(place);
  const price = formatPrice(input.priceMin ?? null, input.priceMax ?? null, input.isFree);
  if (price) parts.push(price);
  const text = parts.join(" · ");
  return text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}.` : "";
}

/** Human label for a source host, and whether its text may be shown. */
export function sourceInfo(name: string): { label: string; facts: boolean } {
  const a = getAdapter(name);
  return { label: a?.label ?? name, facts: a?.contentPolicy === "facts" };
}
