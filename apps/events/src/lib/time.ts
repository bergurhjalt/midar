/**
 * Time helpers. Iceland is UTC+0 all year with no DST, so a "local" Icelandic day is a UTC day.
 * Everything here works on UTC to stay correct regardless of the server's timezone.
 */
import { t, type Lang } from "./i18n";
import { say } from "./say";

export const TIME_ZONE = "Atlantic/Reykjavik";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const WEEKDAY_EN: Record<string, string> = { "sun.": "Sun", "mán.": "Mon", "þri.": "Tue", "mið.": "Wed", "fim.": "Thu", "fös.": "Fri", "lau.": "Sat" };

const WEEKDAY_WORD: Record<Lang, Record<string, string>> = {
  is: { "sun.": "sunnudaga", "mán.": "mánudaga", "þri.": "þriðjudaga", "mið.": "miðvikudaga", "fim.": "fimmtudaga", "fös.": "föstudaga", "lau.": "laugardaga" },
  en: { "sun.": "Sundays", "mán.": "Mondays", "þri.": "Tuesdays", "mið.": "Wednesdays", "fim.": "Thursdays", "fös.": "Fridays", "lau.": "Saturdays" },
  de: { "sun.": "Sonntag", "mán.": "Montag", "þri.": "Dienstag", "mið.": "Mittwoch", "fim.": "Donnerstag", "fös.": "Freitag", "lau.": "Samstag" },
  fr: { "sun.": "dimanche", "mán.": "lundi", "þri.": "mardi", "mið.": "mercredi", "fim.": "jeudi", "fös.": "vendredi", "lau.": "samedi" },
  es: { "sun.": "domingo", "mán.": "lunes", "þri.": "martes", "mið.": "miércoles", "fim.": "jueves", "fös.": "viernes", "lau.": "sábado" },
  it: { "sun.": "domenica", "mán.": "lunedì", "þri.": "martedì", "mið.": "mercoledì", "fim.": "giovedì", "fös.": "venerdì", "lau.": "sabato" },
  pl: { "sun.": "niedzielę", "mán.": "poniedziałek", "þri.": "wtorek", "mið.": "środę", "fim.": "czwartek", "fös.": "piątek", "lau.": "sobotę" },
  zh: { "sun.": "星期日", "mán.": "星期一", "þri.": "星期二", "mið.": "星期三", "fim.": "星期四", "fös.": "星期五", "lau.": "星期六" },
  ja: { "sun.": "日曜日", "mán.": "月曜日", "þri.": "火曜日", "mið.": "水曜日", "fim.": "木曜日", "fös.": "金曜日", "lau.": "土曜日" },
};

const EVERY_DAY: Record<Lang, string> = {
  is: "Alla {day}",
  en: "Every {day}",
  de: "Jeden {day}",
  fr: "Chaque {day}",
  es: "Cada {day}",
  it: "Ogni {day}",
  pl: "W każdy {day}",
  zh: "每{day}",
  ja: "毎週{day}",
};

const DAILY: Record<Lang, string> = {
  is: "Alla daga",
  en: "Every day",
  de: "Täglich",
  fr: "Tous les jours",
  es: "Todos los días",
  it: "Tutti i giorni",
  pl: "Codziennie",
  zh: "每天",
  ja: "毎日",
};

const AND: Record<Lang, string> = {
  is: " og ",
  en: " and ",
  de: " und ",
  fr: " et ",
  es: " y ",
  it: " e ",
  pl: " i ",
  zh: "和",
  ja: "と",
};

const ALLA_DAY: Record<string, string> = {
  sunnudaga: "sun.",
  mánudaga: "mán.",
  þriðjudaga: "þri.",
  miðvikudaga: "mið.",
  fimmtudaga: "fim.",
  föstudaga: "fös.",
  laugardaga: "lau.",
};

function joinDays(days: string[], lang: Lang): string {
  if (days.length <= 1) return days[0] ?? "";
  return `${days.slice(0, -1).join(lang === "zh" || lang === "ja" ? "、" : ", ")}${AND[lang]}${days.at(-1)}`;
}

function weekdayName(token: string, lang: Lang): string | null {
  const short = ALLA_DAY[token] ?? (WEEKDAY_EN[token] ? token : null);
  if (!short) return null;
  return WEEKDAY_WORD[lang][short] ?? null;
}

/** "Vikulega, þri. kl. 13:00" → "Weekly, Tue at 13:00". */
export function englishRecurrence(value: string): string {
  let out = value.replace(/^Vikulega, /, "Weekly, ").replaceAll(" kl. ", " at ");
  for (const [is, en] of Object.entries(WEEKDAY_EN)) out = out.replaceAll(is, en);
  return out;
}

/** Recurrence lines stored in Icelandic, shown in the reader's language. Unknown lines stay as stored. */
export function localiseRecurrence(value: string, lang: Lang): string {
  if (lang === "is") return value;
  const text = value.trim();
  if (text === "Alla daga" || text === "Á hverjum degi") return DAILY[lang];
  const alla = /^Alla (.+?)(?: kl\. (\d{1,2}:\d{2}))?$/.exec(text);
  if (alla) {
    const days = alla[1]!.split(/\s+og\s+/).map((part) => weekdayName(part.trim(), lang));
    if (days.every(Boolean)) {
      const phrase = lang === "pl" ? polishEvery(alla[1]!.split(/\s+og\s+/)) : EVERY_DAY[lang].replace("{day}", joinDays(days as string[], lang));
      return alla[2] ? `${phrase} ${t(lang).at} ${alla[2]}` : phrase;
    }
  }
  const weekly = lang === "en" ? "Weekly" : say(lang, "Vikulega", "Weekly");
  let out = text.replace(/^Vikulega, /, lang === "zh" || lang === "ja" ? weekly : `${weekly}, `);
  out = out.replaceAll(" kl. ", lang === "zh" || lang === "ja" ? " · " : ` ${t(lang).at} `);
  out = out.replaceAll(" og ", AND[lang]);
  for (const short of Object.keys(WEEKDAY_EN)) {
    const word = lang === "en" ? WEEKDAY_EN[short] : lang === "pl" ? `w ${WEEKDAY_WORD.pl[short]}` : WEEKDAY_WORD[lang][short];
    out = out.replaceAll(short, word ?? short);
  }
  return out;
}

const PL_FEMININE = new Set(["sunnudaga", "miðvikudaga", "laugardaga"]);

function polishEvery(parts: string[]): string {
  const days = parts.map((part) => weekdayName(part.trim(), "pl")).filter((day): day is string => Boolean(day));
  if (days.length === 1) {
    const feminine = PL_FEMININE.has(parts[0]!.trim());
    return `${feminine ? "W każdą" : "W każdy"} ${days[0]}`;
  }
  return `W każdy ${joinDays(days, "pl")}`;
}

export function startOfDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** Calendar day in Atlantic/Reykjavik, YYYY-MM-DD. Iceland is UTC+0, and the zone is still named. */
export function reykjavikDay(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** 24-hour clock in Atlantic/Reykjavik, HH:MM. */
export function reykjavikClock(d: Date): string {
  const minutes = reykjavikMinutes(d);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Minutes from midnight in Atlantic/Reykjavik. */
export function reykjavikMinutes(d: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY);
}

export type WhenKey = "idag" | "ikvold" | "amorgun" | "helgin" | "vikan" | "manudur";

/**
 * [from, to) for showings with a clock time. allDay, when set, is the window for all-day listings
 * (a date with no time, stored at 00:00), which belong to their own date and not to a night: without
 * it they use [from, to) too.
 */
export type Range = { from: Date; to?: Date; allDay?: { from: Date; to: Date } };

/**
 * The listing day a moment belongs to, as its 00:00. The night runs until 04:00, so between 00:00 and
 * 03:59 it is still the evening before. Same rule as tonightBounds() and showingDay().
 */
export function listingDayStart(now: Date): Date {
  const today = startOfDay(now);
  return now.getTime() < today.getTime() + 4 * HOUR ? addDays(today, -1) : today;
}

/** Resolve a named window to [from, to). Night events until 04:00 count as "tonight". */
export function rangeFor(when: WhenKey, now = new Date()): Range {
  const today = startOfDay(now);
  // After midnight and before 04:00, "today" and "tonight" are still the evening that began yesterday.
  const day = listingDayStart(now);
  const night = (d: Date) => new Date(addDays(d, 1).getTime() + 4 * HOUR);
  switch (when) {
    case "idag":
      return { from: now, to: night(day), allDay: { from: day, to: addDays(day, 1) } };
    case "ikvold": {
      // Evening starts at 17:00. Before that, "Í kvöld" still means the coming evening, not the afternoon.
      const evening = new Date(day.getTime() + 17 * HOUR);
      const to = night(day);
      // An all-day listing has no evening, so none of them is "tonight".
      return { from: evening > now ? evening : now, to, allDay: { from: to, to } };
    }
    case "amorgun": {
      // Tomorrow's day and night: from 04:00 (earlier belongs to tonight) to 04:00 the day after.
      const tomorrow = addDays(day, 1);
      return { from: new Date(tomorrow.getTime() + 4 * HOUR), to: night(tomorrow), allDay: { from: tomorrow, to: addDays(tomorrow, 1) } };
    }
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
const DATE_LOCALE: Record<Lang, string> = { is: "is-IS", en: "en-GB", de: "de-DE", fr: "fr-FR", es: "es-ES", it: "it-IT", pl: "pl-PL", zh: "zh-Hans", ja: "ja-JP" };
const FMT = Object.fromEntries(Object.entries(DATE_LOCALE).map(([lang, locale]) => [lang, formatters(locale)])) as Record<Lang, ReturnType<typeof formatters>>;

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
  const titled = weekday.charAt(0).toLocaleUpperCase(DATE_LOCALE[lang]) + weekday.slice(1);
  return `${titled} ${formatDateHeading(d, lang)}`;
}

/** Short show day: "Mið. 23. des." in Icelandic and "Wed 23 Dec" in English. */
export function formatShowDay(d: Date, lang: Lang = "is"): string {
  const raw = formatWeekday(d, lang).replace(/\.$/, "");
  const titled = raw.charAt(0).toLocaleUpperCase(DATE_LOCALE[lang]) + raw.slice(1);
  let weekday = titled;
  if (lang === "is") weekday = `${titled}.`;

  return `${weekday} ${formatDateHeading(d, lang)}`;
}

/** A showing after midnight and before 04:00 belongs to the previous calendar day. */
export function showingDay(d: Date): string {
  return new Date(d.getTime() - 4 * 3_600_000).toISOString().slice(0, 10);
}

/**
 * The day a listing is shown under. Night showings until 04:00 belong to the evening before
 * (showingDay); an all-day listing (allDay: the source gave a date and no time) keeps its own date.
 * A real 00:00 start is a night showing like any other. The SQL twin is listingDaySql() in
 * server/data/events.ts; the two must agree.
 */
export function listingDay(d: Date, allDay = false): string {
  return allDay ? isoDay(d) : showingDay(d);
}

/** Whole days from listing day `b` to listing day `a` (ISO dates). */
const dayDiff = (a: string, b: string) => Math.round((parseDay(a).getTime() - parseDay(b).getTime()) / DAY);

/** 17:00 until 04:00 is the evening. */
const isEvening = (d: Date) => d.getUTCHours() >= 17 || d.getUTCHours() < 4;

/** Date heading: "21. des." in Icelandic and "21 Dec" in English. */
export function formatDateHeading(d: Date, lang: Lang = "is"): string {
  const day = formatDayNumber(d, lang).replace(/\.$/, "");
  const month = formatMonth(d, lang);
  if (lang === "zh" || lang === "ja") {
    const monthText = month.endsWith("月") ? month : `${month}月`;
    const dayText = day.endsWith("日") ? day : `${day}日`;
    return `${monthText}${dayText}`;
  }
  if (lang === "en") return `${day} ${month.replace(/\.$/, "")}`;
  if (lang === "is" || lang === "de") return `${day}. ${month.endsWith(".") ? month : `${month}.`}`;
  return `${day} ${month.replace(/\.$/, "")}`;
}

/** Label for a date whose source gave no usable start time. */
const TIME_TBC: Record<Lang, string> = {
  is: "Tími ÓSTAÐFEST",
  en: "Time TBC",
  de: "Uhrzeit offen",
  fr: "Heure à confirmer",
  es: "Hora por confirmar",
  it: "Orario da confermare",
  pl: "Godzina do potwierdzenia",
  zh: "时间待定",
  ja: "時刻は未定",
};

export function timeTbc(lang: Lang = "is"): string {
  return TIME_TBC[lang];
}

/**
 * A start is unconfirmed when the source gave a date and no time (`allDay`), or stored 00:00 as a
 * placeholder: no end, or a window that runs past the night. A 00:00 start that ends before 04:00
 * stays a clock time, including a source that wrote midnight.
 */
export function startTimeUnconfirmed(start: Date, allDay = false, end?: Date | null): boolean {
  if (allDay) return true;
  if (start.getUTCHours() !== 0 || start.getUTCMinutes() !== 0) return false;
  if (!end) return true;
  return end.getTime() - start.getTime() >= 4 * 60 * 60 * 1000;
}

/**
 * "Í kvöld kl. 21:00", "Á morgun kl. 19:30", "fös. 6. nóv. kl. 20:00"; unconfirmed: "Í dag · Tími ÓSTAÐFEST".
 * English likewise. Today and tomorrow are listing days (the night runs to 04:00), the same days the
 * lists group by: at 21:00 a 00:30 showing is "Í kvöld kl. 00:30", and so is a 01:00 showing at 00:30.
 * A clock time is shown unless the start is unconfirmed, including a real "00:00".
 */
export function formatWhen(d: Date, now = new Date(), lang: Lang = "is", allDay = false): string {
  const s = t(lang);
  const diff = dayDiff(listingDay(d, allDay), showingDay(now));
  const time = allDay ? ` · ${timeTbc(lang)}` : ` ${s.at} ${formatTime(d, lang)}`;
  if (diff === 0) return `${!allDay && isEvening(d) ? s.tonightShort : s.today}${time}`;
  if (diff === 1) return `${s.tomorrowShort}${time}`;
  return `${formatDay(d, lang)}${time}`;
}

/** Relative day label without the time: "Í dag", "Á morgun", "fös. 6. nóv."; by listing day, like formatWhen. */
export function formatDayLabel(d: Date, now = new Date(), lang: Lang = "is", allDay = false): string {
  const s = t(lang);
  const diff = dayDiff(listingDay(d, allDay), showingDay(now));
  if (diff === 0) return s.today;
  if (diff === 1) return s.tomorrowShort;
  return formatDay(d, lang);
}

/**
 * The line an exhibition, a run or a programme shows instead of a clock time: "Stendur yfir til
 * 14. des.", "Opnar 21. nóv.", "Lokadagur í dag". Programmes get their cadence. It never says the
 * place is open today: a run's source gives dates, not opening days.
 */
export function formatRange(input: { rangeStart: string | null; rangeEnd: string | null; recurrence?: string | null; kind: string }, now = new Date(), lang: Lang = "is"): string {
  const s = t(lang);
  if (input.kind === "programme" && input.recurrence) {
    const stamp = input.rangeEnd ? formatShortDate(parseDay(input.rangeEnd), lang) : "";
    const end = !stamp ? "" : lang === "ja" ? ` · ${stamp}まで` : lang === "zh" ? ` · 至${stamp}` : ` · ${s.until} ${stamp}`;
    return `${localiseRecurrence(input.recurrence, lang)}${end}`;
  }
  const today = startOfDay(now);
  const start = input.rangeStart ? parseDay(input.rangeStart) : null;
  const end = input.rangeEnd ? parseDay(input.rangeEnd) : null;
  if (start && start > today) return `${s.opens} ${formatShortDate(start, lang)}`;
  if (end && end.getTime() === today.getTime()) return s.lastDayToday;
  if (end) {
    // "17. jan." while the date cannot be mistaken for another year; past ~10 months ahead it carries the year.
    const near = end.getTime() - today.getTime() < 300 * DAY;
    const stamp = near
      ? formatShortDate(end, lang)
      : lang === "zh" || lang === "ja"
        ? `${end.getUTCFullYear()}年${formatShortDate(end, lang)}`
        : `${formatShortDate(end, lang)} ${end.getUTCFullYear()}`;
    return s.runsUntil(stamp);
  }
  return s.runsNow;
}

/** The next `count` days starting today, as ISO day strings, for the date strip. */
export function nextDays(now = new Date(), count = 14): string[] {
  const today = startOfDay(now);
  return Array.from({ length: count }, (_, i) => isoDay(addDays(today, i)));
}
