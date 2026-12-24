import { t, type Lang } from "./i18n";
import { listingDay, showingDay } from "./time";

type Showable = { starts: Date[]; occurrenceCount: number; untimed?: number[] };

/** The start is an all-day listing (a date with no clock time), so no time is shown for it. */
export function isUntimed(event: { untimed?: number[] }, d: Date): boolean {
  return event.untimed?.includes(d.getTime()) ?? false;
}

/** The showings on `day` (ISO), by the same rule as the SQL grouping (listingDay); with no day, every start. */
export function timesForDay(event: Showable, day?: string): Date[] {
  if (!day) return event.starts;
  return event.starts.filter((d) => listingDay(d, isUntimed(event, d)) === day);
}

/**
 * The count line under a card: "3 sýningar í dag" only when the card is shown under today,
 * "3 sýningar" under any other day and in Stendur yfir (no day). Null for a single showing.
 */
export function showingsLabel(event: Showable, lang: Lang, day?: string, now: Date = new Date()): string | null {
  const count = day ? timesForDay(event, day).length : event.occurrenceCount;
  if (count <= 1) return null;
  const base = t(lang).showings(count);
  if (!day || day !== showingDay(now)) return base;
  const today = { is: "í dag", en: "today", de: "heute", fr: "aujourd'hui", es: "hoy", it: "oggi", pl: "dzisiaj", zh: "今天", ja: "本日" }[lang];
  return lang === "zh" || lang === "ja" ? `${today} ${base}` : `${base} ${today}`;
}
