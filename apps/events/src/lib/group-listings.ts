import type { EventSummary } from "@/server/data/events";
import { listingDay as dayOf } from "./time";

/** Which spoken language a cinema listing is: an Icelandic dub or the English original. */
export type LanguageCut = "is" | "en" | "orig";

/** A merged card lists the cuts it holds; an unmarked cinema listing is the original language. */
export function mergeCuts(a: { cuts?: LanguageCut[]; kind?: string }, b: { cuts?: LanguageCut[]; kind?: string }): LanguageCut[] {
  const own = (x: { cuts?: LanguageCut[]; kind?: string }): LanguageCut[] => (x.cuts?.length ? x.cuts : x.kind === undefined || x.kind === "film" ? ["orig"] : []);
  const merged = [...new Set([...own(a), ...own(b)])];
  return merged.length === 1 && merged[0] === "orig" ? [] : merged;
}

// "(íslenskt tal)", "(ísl. tal)", "ÍSL. TAL", "- Íslensk talsetning", "(enskt tal)", "ENS TAL", "(með íslensku tali)".
const CUT_IS = String.raw`(?:með\s+)?(?:íslensk(?:t|u|ri)?|ísl\.?)\s*(?:tal(?:i|setning)?|talsett)`;
const CUT_EN = String.raw`(?:með\s+)?(?:ensk(?:t|u|ri)?|ens\.?)\s*tali?|original version`;
const CUT_ANY = new RegExp(String.raw`\s*(?:\(\s*(${CUT_IS}|${CUT_EN})\s*\)|\[\s*(${CUT_IS}|${CUT_EN})\s*\]|(?:\s+[-–:|/])?\s+(${CUT_IS}|${CUT_EN}))\s*$`, "iu");
const IS_TEST = new RegExp(`^${CUT_IS}$`, "iu");
// "ÍSL.TAL - Coyote vs. Acme": the marker first, then a separator.
const CUT_PREFIX = new RegExp(String.raw`^\s*(${CUT_IS}|${CUT_EN})\s*[-–:|/]\s+`, "iu");

/** Split a cinema title into the work and its language cut. "Galdraríkið Hexe ÍSL. TAL" gives { base: "Galdraríkið Hexe", cut: "is" }. */
export function languageCut(title: string): { base: string; cut: LanguageCut | null } {
  const trimmed = title.trim();
  const prefix = trimmed.match(CUT_PREFIX);
  if (prefix && trimmed.length > prefix[0].length) return { base: trimmed.slice(prefix[0].length).trim(), cut: IS_TEST.test(prefix[1]!.trim()) ? "is" : "en" };
  const match = trimmed.match(CUT_ANY);
  if (!match || match.index == null) return { base: trimmed, cut: null };
  const marker = (match[1] ?? match[2] ?? match[3] ?? "").trim();
  const base = trimmed.slice(0, match.index).replace(/[\s\-–:|/]+$/u, "").trim();
  if (!base) return { base: trimmed, cut: null };
  return { base, cut: IS_TEST.test(marker) ? "is" : "en" };
}

/** The work a listing belongs to, across cinemas, sources and language cuts. */
export function workKey(title: string): string {
  return normalizeTitle(languageCut(title).base);
}

/** Title key used to decide that two cards are the same work on the same day. */
export function normalizeTitle(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("is")
    .replace(/[^a-z0-9áðéíóúýþæö]+/gi, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function listingDay(event: Pick<EventSummary, "nextStart"> & { allDay?: boolean }, day?: string): string {
  if (day) return day;
  return dayOf(event.nextStart, event.allDay ?? false);
}

export function listingKey(event: Pick<EventSummary, "title" | "nextStart"> & { allDay?: boolean }, day?: string): string {
  return `${workKey(event.title)}|${listingDay(event, day)}`;
}

/**
 * One card per work and day. Showtimes and cinemas from the separate listings are merged onto
 * the first card, so a film is not repeated once per cinema or once per showing.
 */
export function groupListings(events: EventSummary[], day?: string): EventSummary[] {
  return mergeBy(events, (event) => listingKey(event, day));
}

/**
 * One card per work for a whole section (a home rail, the weekend column), whatever the day.
 * Language cuts of one film become one card that lists its cuts.
 */
export function groupWorks(events: EventSummary[]): EventSummary[] {
  return mergeBy(events, (event) => workKey(event.title));
}

function withCut(event: EventSummary): EventSummary {
  const { base, cut } = languageCut(event.title);
  const cuts = [...new Set([...(event.cuts ?? []), ...(cut ? [cut] : [])])];
  return cut ? { ...event, title: base, cuts } : { ...event, cuts };
}

function mergeBy(events: EventSummary[], keyOf: (event: EventSummary) => string): EventSummary[] {
  const groups = new Map<string, EventSummary>();
  for (const raw of events) {
    const key = keyOf(raw);
    const event = withCut(raw);
    const current = groups.get(key);
    if (!current) {
      groups.set(key, {
        ...event,
        starts: [...event.starts],
        untimed: [...(event.untimed ?? [])],
        venueNames: event.venueNames?.length ? [...event.venueNames] : event.venueName ? [event.venueName] : [],
      });
      continue;
    }
    const starts = [...current.starts, ...event.starts].sort((a, b) => a.getTime() - b.getTime());
    const uniqueStarts = [...new Map(starts.map((start) => [start.toISOString(), start])).values()];
    const venueNames = [...(current.venueNames ?? []), ...(event.venueNames?.length ? event.venueNames : [event.venueName])].filter((name): name is string => Boolean(name));
    groups.set(key, {
      ...current,
      cuts: mergeCuts(current, event),
      categorySlugs: [...new Set([...(current.categorySlugs ?? []), ...(event.categorySlugs ?? [])])],
      windowDays: Math.max(current.windowDays ?? 0, event.windowDays ?? 0),
      picture: current.picture ?? event.picture,
      starts: uniqueStarts.slice(0, 12),
      untimed: [...new Set([...(current.untimed ?? []), ...(event.untimed ?? [])])],
      occurrenceCount: current.occurrenceCount + event.occurrenceCount,
      nextStart: current.nextStart < event.nextStart ? current.nextStart : event.nextStart,
      allDay: current.nextStart < event.nextStart ? current.allDay : event.nextStart < current.nextStart ? event.allDay : current.allDay && event.allDay,
      venueName: [...new Set(venueNames)].join(" · "),
      venueNames: [...new Set(venueNames)],
      priceMin: [current.priceMin, event.priceMin].filter((n): n is number => typeof n === "number" && n > 0).sort((a, b) => a - b)[0] ?? current.priceMin,
      priceMax: [current.priceMax, event.priceMax].filter((n): n is number => typeof n === "number" && n > 0).sort((a, b) => b - a)[0] ?? current.priceMax,
    });
  }
  return [...groups.values()].map((event) => {
    const venues = event.venueNames ?? [];
    if (venues.length > 1 && event.picture?.fromVenue) return { ...event, picture: null };
    return event;
  });
}

/** What makes a listing long-running on a day-grouped page. */
export type RunInfo = Pick<EventSummary, "title" | "rangeStart" | "rangeEnd" | "windowDays">;

/** Days in the window on which one work plays before it leaves the day list for Stendur yfir. */
export const LONG_RUN_DAYS = 4;

/**
 * Works that run for a while: on at least LONG_RUN_DAYS days of the window (counted in the
 * database, before the per-day cap), or with a published run of two weeks or more. Counted per
 * work, so two sources for one series are one long run.
 */
export function longRunningKeys(groups: { day: string; items: RunInfo[] }[]): Set<string> {
  const days = new Map<string, Set<string>>();
  const keys = new Set<string>();
  for (const group of groups) {
    for (const item of group.items) {
      const key = workKey(item.title);
      const seen = days.get(key) ?? new Set<string>();
      seen.add(group.day);
      days.set(key, seen);
      const span = item.rangeStart && item.rangeEnd ? (Date.parse(item.rangeEnd) - Date.parse(item.rangeStart)) / 86_400_000 : 0;
      if ((item.windowDays ?? 0) >= LONG_RUN_DAYS || span >= 14) keys.add(key);
    }
  }
  for (const [key, seen] of days) if (seen.size >= LONG_RUN_DAYS) keys.add(key);
  return keys;
}

/**
 * Theatre and comedy only. A concert that is also tagged theatre (a show in Borgarleikhúsið) stays out;
 * a musical is theatre, so a title that says söngleikur or musical stays in.
 */
export function isStage(event: Pick<EventSummary, "title" | "categorySlug" | "categorySlugs">): boolean {
  const slugs = event.categorySlugs?.length ? event.categorySlugs : event.categorySlug ? [event.categorySlug] : [];
  if (!slugs.some((slug) => slug === "leikhus" || slug === "uppistand")) return false;
  if (event.categorySlug !== "leikhus" && event.categorySlug !== "uppistand" && !slugs.includes("tonlist")) return false;
  return !slugs.includes("tonlist") || /söngleik|musical/i.test(event.title);
}

