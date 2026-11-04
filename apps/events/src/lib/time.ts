/**
 * Time helpers. Iceland is UTC+0 all year with no DST, so a "local" Icelandic day is a UTC day.
 * Everything here works on UTC to stay correct regardless of the server's timezone.
 */
export const TIME_ZONE = "Atlantic/Reykjavik";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export function startOfDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY);
}

export type WhenKey = "ikvold" | "amorgun" | "helgin" | "vikan" | "manudur";

export type Range = { from: Date; to?: Date };

/** Resolve a named window to [from, to). Night events until 04:00 count as "tonight". */
export function rangeFor(when: WhenKey, now = new Date()): Range {
  const today = startOfDay(now);
  switch (when) {
    case "ikvold":
      return { from: now, to: new Date(addDays(today, 1).getTime() + 4 * HOUR) };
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

const fmtTime = new Intl.DateTimeFormat("is-IS", { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });
const fmtDay = new Intl.DateTimeFormat("is-IS", { weekday: "short", day: "numeric", month: "short", timeZone: TIME_ZONE });
const fmtLongDay = new Intl.DateTimeFormat("is-IS", { weekday: "long", day: "numeric", month: "long", timeZone: TIME_ZONE });
const fmtDate = new Intl.DateTimeFormat("is-IS", { day: "numeric", month: "long", timeZone: TIME_ZONE });

export const formatTime = (d: Date) => fmtTime.format(d);
export const formatDay = (d: Date) => fmtDay.format(d);
export const formatLongDay = (d: Date) => fmtLongDay.format(d);
export const formatDate = (d: Date) => fmtDate.format(d);

/** Midnight means "no start time given" (all-day listings such as exhibitions), so no clock time is shown. */
export const isAllDay = (d: Date) => d.getUTCHours() === 0 && d.getUTCMinutes() === 0;

/** "Í kvöld kl. 21:00", "Á morgun kl. 19:30", "fös. 6. nóv. kl. 20:00"; all-day: "Í dag", "fös. 6. nóv.". */
export function formatWhen(d: Date, now = new Date()): string {
  const diff = Math.round((startOfDay(d).getTime() - startOfDay(now).getTime()) / DAY);
  const time = isAllDay(d) ? "" : ` kl. ${formatTime(d)}`;
  if (diff === 0) return `${d.getUTCHours() >= 17 ? "Í kvöld" : "Í dag"}${time}`;
  if (diff === 1) return `Á morgun${time}`;
  return `${formatDay(d)}${time}`;
}
