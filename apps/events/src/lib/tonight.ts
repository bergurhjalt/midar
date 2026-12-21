import { addDays, startOfDay } from "./time";

const HOUR = 3_600_000;
export const TONIGHT_GRACE_MS = 15 * 60_000;

/** Evening window: 17:00 until 04:00. After midnight the window started yesterday. */
export function tonightBounds(now: Date): { from: Date; to: Date; grace: Date } {
  const today = startOfDay(now);
  const four = new Date(today.getTime() + 4 * HOUR);
  const anchor = now < four ? addDays(today, -1) : today;
  const from = new Date(anchor.getTime() + 17 * HOUR);
  const to = new Date(addDays(anchor, 1).getTime() + 4 * HOUR);
  const grace = new Date(Math.max(now.getTime() - TONIGHT_GRACE_MS, from.getTime()));
  return { from, to, grace };
}

/**
 * Still on tonight: a start from now (15 min grace) until 04:00, or an earlier evening
 * start whose published end is still ahead. A start with no end, more than 15 min ago, is over.
 */
export function isStillTonight(start: Date, end: Date | null | undefined, now: Date): boolean {
  const { from, to, grace } = tonightBounds(now);
  if (start.getTime() < from.getTime() || start.getTime() >= to.getTime()) return false;
  if (start.getTime() >= grace.getTime()) return true;
  return end != null && end.getTime() > now.getTime();
}

/** Keep tonight's remaining rows. Fewer than `limit` are topped up from tomorrow. */
export function fillTonight<T extends { id: string }>(tonight: T[], tomorrow: T[], limit = 5): { tonight: T[]; tomorrow: T[]; empty: boolean } {
  const head = tonight.slice(0, limit);
  if (head.length >= limit) return { tonight: head, tomorrow: [], empty: false };
  const seen = new Set(head.map((item) => item.id));
  const extra = tomorrow.filter((item) => !seen.has(item.id)).slice(0, limit - head.length);
  return { tonight: head, tomorrow: extra, empty: head.length === 0 };
}
