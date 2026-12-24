import { getAdapter } from "@midar/ingest";
import { formatPrice } from "./format";
import { t, type Lang } from "./i18n";
import { formatLongDay, formatTime, timeTbc } from "./time";
import { forLang } from "./say";

/** When a source says there is no admission charge. We say whose word it is, and never "free". */
export const NO_ADMISSION = { is: "Enginn aðgangseyrir (skv. skipuleggjanda)", en: "No admission charge (per organiser)" };

/**
 * Our own one-line summary, written from structured facts only. Used for events whose only
 * description would have come from an editorial source (see INGEST.md, "Content rights").
 */
export function factSummary(
  input: {
    categoryName?: string | null;
    startsAt?: Date | null;
    /** startsAt is a date with no clock time. */
    allDay?: boolean;
    occurrenceCount: number;
    venueName?: string | null;
    city?: string | null;
    priceMin?: number | null;
    priceMax?: number | null;
    isFree?: boolean;
  },
  lang: Lang = "is",
): string {
  const parts: string[] = [];
  if (input.categoryName) parts.push(input.categoryName);
  if (input.startsAt) {
    const day = formatLongDay(input.startsAt, lang);
    const when = input.allDay ? `${day} · ${timeTbc(lang)}` : `${day} ${t(lang).at} ${formatTime(input.startsAt, lang)}`;
    const more = input.occurrenceCount - 1;
    const tail = lang === "en" ? ` and ${more} more ${more === 1 ? "date" : "dates"}` : ` og ${more} fleiri dagsetningar`;
    parts.push(more > 0 ? `${when}${tail}` : when);
  }
  const place = [input.venueName, input.city].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(", ");
  if (place) parts.push(place);
  const price = formatPrice(input.priceMin ?? null, input.priceMax ?? null, input.isFree, lang);
  if (price) parts.push(price);
  else if (input.isFree) parts.push(forLang(lang, NO_ADMISSION));
  const text = parts.join(" · ");
  if (!text) return "";
  const line = `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
  return line.endsWith(".") ? line : `${line}.`;
}

/** Human label for a source host, and whether its text may be shown. */
export function sourceInfo(name: string): { label: string; facts: boolean } {
  const a = getAdapter(name);
  return { label: a?.label ?? name, facts: a?.contentPolicy === "facts" };
}
