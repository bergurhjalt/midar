/**
 * Last chance: exhibitions closing within 7 days, final showings, almost sold out only when a
 * source states it, and films in their last week when cinema data reaches far enough to prove it.
 * Pure rules. The database loader lives in server/data/last-chance.ts.
 */
import { addDays, isoDay, parseDay, startOfDay } from "./time";
import type { Lang } from "./locale";

export const LAST_CHANCE_DAYS = 7;

export type LastChanceType = "syningar" | "svid" | "bio";
export type LastChanceReasonKind = "closes" | "final" | "almost" | "film";

export type LastChanceWindow = { today: string; lastDay: string };

/** Inclusive window: today through today + 7 days, Atlantic/Reykjavik calendar days. */
export function lastChanceWindow(now: Date): LastChanceWindow {
  const today = isoDay(startOfDay(now));
  return { today, lastDay: isoDay(addDays(parseDay(today), LAST_CHANCE_DAYS)) };
}

export function dayInWindow(day: string, window: LastChanceWindow): boolean {
  return day >= window.today && day <= window.lastDay;
}

const LAST_TITLE = /lokasýning|síðasta sýning|final showing|last show/i;
const ALMOST = /(?:ör)?fáir miðar eftir|almost sold out|næstum uppselt|few tickets left/i;

/** True only when those words are in the source title. */
export function titleSaysLastShowing(title: string | null | undefined): boolean {
  return Boolean(title && LAST_TITLE.test(title));
}

/** True only when a source field or text states almost sold out. Never inferred from sold_out. */
export function sourceStatesAlmostSoldOut(text: string | null | undefined): boolean {
  return Boolean(text && ALMOST.test(text));
}

export function exhibitionClosesSoon(input: {
  kind: string;
  rangeEnd: string | null;
  window: LastChanceWindow;
}): boolean {
  if (input.kind !== "exhibition" && input.kind !== "programme") return false;
  if (!input.rangeEnd) return false;
  return dayInWindow(input.rangeEnd, input.window);
}

/**
 * A run is final when it has two or more upcoming occurrences, the last one falls in the 7 day
 * window, and nothing later is listed. A source title that names the last showing also counts,
 * still only when no later occurrence sits beyond the window.
 */
export function isFinalShowing(input: {
  kind: string;
  cancelled: boolean;
  upcomingCount: number;
  lastUpcomingDay: string | null;
  laterThanWindow: boolean;
  title: string;
  titleEn?: string | null;
  window: LastChanceWindow;
}): boolean {
  if (input.kind === "film") return false;
  if (input.cancelled) return false;
  if (!input.lastUpcomingDay || input.laterThanWindow) return false;
  if (!dayInWindow(input.lastUpcomingDay, input.window)) return false;
  if (titleSaysLastShowing(input.title) || titleSaysLastShowing(input.titleEn)) return true;
  return input.upcomingCount >= 2;
}

/**
 * Last week of a film: latest listed showing is in the 7 day window, and cinema data for that
 * film's cinemas reaches at least 7 days beyond that showing.
 */
export function isFilmLastWeek(input: {
  latestShowingDay: string | null;
  cinemaHorizonDay: string | null;
  window: LastChanceWindow;
}): boolean {
  if (!input.latestShowingDay || !input.cinemaHorizonDay) return false;
  if (!dayInWindow(input.latestShowingDay, input.window)) return false;
  const needed = isoDay(addDays(parseDay(input.latestShowingDay), LAST_CHANCE_DAYS));
  return input.cinemaHorizonDay >= needed;
}

export type LastChanceCandidate = {
  key: string;
  type: LastChanceType;
  reason: LastChanceReasonKind;
  endDay: string;
  importance: number;
  soldOut: boolean;
};

/** One card per event or film. Sold out items stay off this list. */
export function selectLastChance<T extends LastChanceCandidate>(items: T[]): T[] {
  const byKey = new Map<string, T>();
  for (const item of items) {
    if (item.soldOut) continue;
    const prev = byKey.get(item.key);
    if (!prev) {
      byKey.set(item.key, item);
      continue;
    }
    if (item.endDay < prev.endDay || (item.endDay === prev.endDay && item.importance > prev.importance)) {
      byKey.set(item.key, item);
    }
  }
  return [...byKey.values()].sort((a, b) => a.endDay.localeCompare(b.endDay) || b.importance - a.importance || a.key.localeCompare(b.key));
}

export function lastChanceTypeOf(kind: string): LastChanceType {
  if (kind === "film") return "bio";
  if (kind === "exhibition" || kind === "programme") return "syningar";
  return "svid";
}

export function reasonLabel(kind: LastChanceReasonKind, endDay: string, lang: Lang, formatDay: (day: string, lang: Lang) => string): string {
  const date = formatDay(endDay, lang);
  if (kind === "closes") return lang === "en" ? `Closes ${date}` : `Lýkur ${date}`;
  if (kind === "final") return lang === "en" ? `Final showing ${date}` : `Síðasta sýning ${date}`;
  if (kind === "almost") return lang === "en" ? "Almost sold out" : "Næstum uppselt";
  return lang === "en" ? "Last week of showings" : "Síðasta sýningarvika";
}
