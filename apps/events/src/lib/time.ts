/**
 * Time helpers. Iceland is UTC+0 all year with no DST, so a "local" Icelandic day is a UTC day.
 * Everything here works on UTC to stay correct regardless of the server's timezone.
 */
import { t, type Lang } from "./i18n";

export const TIME_ZONE = "Atlantic/Reykjavik";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export function startOfDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY);
}

export type WhenKey = "idag" | "ikvold" | "amorgun" | "helgin" | "vikan" | "manudur";

export type Range = { from: Date; to?: Date };

/** Resolve a named window to [from, to). Night events until 04:00 count as "tonight". */
export function rangeFor(when: WhenKey, now = new Date()): Range {
  const today = startOfDay(now);
  switch (when) {
    case "idag":
      return { from: now, to: new Date(addDays(today, 1).getTime() + 4 * HOUR) };
    case "ikvold": {
      // Evening starts at 17:00. Before that, "Í kvöld" still means the coming evening, not the afternoon.
      const evening = new Date(today.getTime() + 17 * HOUR);
      return { from: evening > now ? evening : now, to: new Date(addDays(today, 1).getTime() + 4 * HOUR) };
    }
    case "amorgun":
      return { from: addDays(today, 1), to: addDays(today, 2) };
    case "helgin": {
      const dow = now.getUTCDay(); // 0 = Sunday
      // Friday 17:00 to Monday 00:00 of the current or coming weekend.
      const daysToFri = dow === 0 ? -2 : dow === 6 ? -1 : 5 - dow;
      const fri = new Date(addDays(today, daysToFri).getTime() + 17 * HOUR);
      const mon = addDays(today, daysToFri + 3);
      return { from: fri > now ? fri : now, to: mon };
    }
    case "vikan":
      return { from: now, to: addDays(today, 7) };
    case "manudur":
      return { from: now, to: addDays(today, 31) };
  }
}

/** Parse YYYY-MM-DD as an Icelandic (UTC) day start. */
export function parseDay(s: string): Date {
  return new Date(`${s}T00:00:00Z`);
}

export const isoDay = (d: Date): string => d.toISOString().slice(0, 10);

/** [from, to) for one calendar day; today starts now so past showings drop out, and the night runs to 04:00. */
export function rangeForDay(day: string, now = new Date()): Range {
  const start = parseDay(day);
  const today = startOfDay(now);
  const from = start.getTime() === today.getTime() ? now : start;
  return { from: from < now ? now : from, to: new Date(addDays(start, 1).getTime() + 4 * HOUR) };
}

const formatters = (locale: string) => ({
  time: new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TIME_ZONE }),
  day: new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: TIME_ZONE }),
  longDay: new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: TIME_ZONE }),
  date: new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: TIME_ZONE }),
  shortDate: new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: TIME_ZONE }),
  weekday: new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: TIME_ZONE }),
  weekdayLong: new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: TIME_ZONE }),
  dayNum: new Intl.DateTimeFormat(locale, { day: "numeric", timeZone: TIME_ZONE }),
  month: new Intl.DateTimeFormat(locale, { month: "short", timeZone: TIME_ZONE }),
});
const FMT: Record<Lang, ReturnType<typeof formatters>> = { is: formatters("is-IS"), en: formatters("en-GB") };

export const formatTime = (d: Date, lang: Lang = "is") => FMT[lang].time.format(d);
export const formatDay = (d: Date, lang: Lang = "is") => FMT[lang].day.format(d);
export const formatLongDay = (d: Date, lang: Lang = "is") => FMT[lang].longDay.format(d);
export const formatDate = (d: Date, lang: Lang = "is") => FMT[lang].date.format(d);
export const formatShortDate = (d: Date, lang: Lang = "is") => FMT[lang].shortDate.format(d);
export const formatWeekday = (d: Date, lang: Lang = "is") => FMT[lang].weekday.format(d);
export const formatWeekdayLong = (d: Date, lang: Lang = "is") => FMT[lang].weekdayLong.format(d);
export const formatDayNumber = (d: Date, lang: Lang = "is") => FMT[lang].dayNum.format(d);
export const formatMonth = (d: Date, lang: Lang = "is") => FMT[lang].month.format(d);

/** Weekday and date: "Þriðjudagur 22. des." The month stays lowercase in Icelandic. */
export function formatWeekdayDate(d: Date, lang: Lang = "is"): string {
  const weekday = formatWeekdayLong(d, lang);
  const titled = weekday.charAt(0).toLocaleUpperCase(lang === "is" ? "is-IS" : "en-GB") + weekday.slice(1);
  return `${titled} ${formatDateHeading(d, lang)}`;
}

/** Short show day: "Mið. 23. des." in Icelandic and "Wed 23 Dec" in English. */
export function formatShowDay(d: Date, lang: Lang = "is"): string {
  const raw = formatWeekday(d, lang).replace(/\.$/, "");
  const titled = raw.charAt(0).toLocaleUpperCase(lang === "is" ? "is-IS" : "en-GB") + raw.slice(1);
  const weekday = lang === "is" ? `${titled}.` : titled;
  return `${weekday} ${formatDateHeading(d, lang)}`;
}

/** A showing after midnight and before 04:00 belongs to the previous calendar day. */
export function showingDay(d: Date): string {
  return new Date(d.getTime() - 4 * 3_600_000).toISOString().slice(0, 10);
}

/**
 * The day a listing is shown under. Night showings until 04:00 belong to the evening before
 * (showingDay), but a midnight start means "all day, no clock time" (isAllDay) and keeps its own
 * date. The SQL twin is LISTING_DAY_SQL in server/data/events.ts; the two must agree.
 */
export function listingDay(d: Date): string {
  return isAllDay(d) ? isoDay(d) : showingDay(d);
}

/** Date heading: "21. des." in Icelandic and "21 Dec" in English. */
export function formatDateHeading(d: Date, lang: Lang = "is"): string {
  const day = formatDayNumber(d, lang).replace(/\.$/, "");
  const month = formatMonth(d, lang);
  if (lang === "en") return `${day} ${month.replace(/\.$/, "")}`;
  return `${day}. ${month.endsWith(".") ? month : `${month}.`}`;
}

/** Midnight means "no start time given" (all-day listings such as exhibitions), so no clock time is shown. */
export const isAllDay = (d: Date) => d.getUTCHours() === 0 && d.getUTCMinutes() === 0;

/** "Í kvöld kl. 21:00", "Á morgun kl. 19:30", "fös. 6. nóv. kl. 20:00"; all-day: "Í dag", "fös. 6. nóv.". English likewise. */
export function formatWhen(d: Date, now = new Date(), lang: Lang = "is"): string {
  const s = t(lang);
  const diff = Math.round((startOfDay(d).getTime() - startOfDay(now).getTime()) / DAY);
  const time = isAllDay(d) ? "" : ` ${s.at} ${formatTime(d, lang)}`;
  if (diff === 0) return `${d.getUTCHours() >= 17 ? s.tonightShort : s.today}${time}`;
  if (diff === 1) return `${s.tomorrowShort}${time}`;
  return `${formatDay(d, lang)}${time}`;
}

/** Relative day label without the time: "Í dag", "Á morgun", "fös. 6. nóv.". */
export function formatDayLabel(d: Date, now = new Date(), lang: Lang = "is"): string {
  const s = t(lang);
  const diff = Math.round((startOfDay(d).getTime() - startOfDay(now).getTime()) / DAY);
  if (diff === 0) return s.today;
  if (diff === 1) return s.tomorrowShort;
  return formatDay(d, lang);
}

/**
 * The line an exhibition or programme shows instead of a clock time: "Opið í dag · til 14. des.",
 * "Opnar 21. nóv.", "Lokadagur í dag". Programmes get their cadence.
 */
export function formatRange(input: { rangeStart: string | null; rangeEnd: string | null; recurrence?: string | null; kind: string }, now = new Date(), lang: Lang = "is"): string {
  const s = t(lang);
  if (input.kind === "programme" && input.recurrence) {
    const end = input.rangeEnd ? ` · ${s.until} ${formatShortDate(parseDay(input.rangeEnd), lang)}` : "";
    return `${lang === "en" ? input.recurrence.replace(/^Vikulega, /, "Weekly, ").replace(" kl. ", " at ") : input.recurrence}${end}`;
  }
  const today = startOfDay(now);
  const start = input.rangeStart ? parseDay(input.rangeStart) : null;
  const end = input.rangeEnd ? parseDay(input.rangeEnd) : null;
  if (start && start > today) return `${s.opens} ${formatShortDate(start, lang)}`;
  if (end && end.getTime() === today.getTime()) return s.lastDayToday;
  if (end) {
    const stamp = end.getUTCFullYear() === today.getUTCFullYear() ? formatShortDate(end, lang) : `${formatDate(end, lang)} ${end.getUTCFullYear()}`;
    return `${s.openToday} · ${s.until} ${stamp}`;
  }
  return s.openToday;
}

/** The next `count` days starting today, as ISO day strings, for the date strip. */
export function nextDays(now = new Date(), count = 14): string[] {
  const today = startOfDay(now);
  return Array.from({ length: count }, (_, i) => isoDay(addDays(today, i)));
}
