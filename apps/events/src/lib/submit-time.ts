import { isoDay, parseDay } from "./time";

/** A real calendar day: "2026-99-99" and "2026-02-30" (which Date rolls over to 2 March) are refused. */
export function isCalendarDay(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = parseDay(s);
  return !Number.isNaN(d.getTime()) && isoDay(d) === s;
}

/** 00:00 to 23:59; "99:99" and "24:00" are refused. */
export const CLOCK_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Iceland is UTC all year, so a local date and time is a UTC instant. */
const instant = (date: string, time: string) => new Date(parseDay(date).getTime() + (Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))) * 60_000);

/**
 * Start and end of a submitted event. An end time before the start time is the next morning
 * (22:00 to 02:00); an end equal to the start is no end. Null when the start is not a real moment.
 */
export function submittedTimes(date: string, time: string, endTime?: string): { startsAt: Date; endsAt: Date | null } | null {
  if (!isCalendarDay(date) || !CLOCK_RE.test(time) || (endTime && !CLOCK_RE.test(endTime))) return null;
  const startsAt = instant(date, time);
  if (Number.isNaN(startsAt.getTime())) return null;
  let endsAt = endTime ? instant(date, endTime) : null;
  if (endsAt && endsAt < startsAt) endsAt = new Date(endsAt.getTime() + 86_400_000);
  return { startsAt, endsAt: endsAt && endsAt > startsAt ? endsAt : null };
}
