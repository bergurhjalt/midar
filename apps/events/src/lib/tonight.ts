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

export type HomeItem = { id: string };

/**
 * One slot per item. The wide layout never pads Í kvöld, because Á morgun sits beside it.
 * The narrow tab view may pad Í kvöld from tomorrow, and those rows then leave the Á morgun tab.
 */
export function placeHomeItems<T extends HomeItem>(input: {
  tonight: T[];
  tomorrow: T[];
  weekend: T[];
  rails: T[][];
  /** Cards with their own picture. Posters stay in the columns and out of the mosaic. */
  mosaic?: T[];
  mosaicLimit?: number;
  /** What counts as the same item. Default: the id. The home passes the work key, so two sources for one show are one slot. */
  keyOf?: (item: T) => string;
  columnLimit?: number;
}): {
  wide: { mosaic: T[]; tonight: T[]; tomorrow: T[]; weekend: T[]; rails: T[][] };
  narrow: { mosaic: T[]; tonight: T[]; tonightExtra: T[]; tomorrow: T[]; weekend: T[]; rails: T[][] };
} {
  const mosaicLimit = input.mosaicLimit ?? 5;
  const columnLimit = input.columnLimit ?? 5;
  const mosaicPool = input.mosaic ?? input.tonight;
  const keyOf = input.keyOf ?? ((item: T) => item.id);
  const take = (used: Set<string>, items: T[], n: number) => {
    const out: T[] = [];
    for (const item of items) {
      const key = keyOf(item);
      if (used.has(key)) continue;
      used.add(key);
      out.push(item);
      if (out.length >= n) break;
    }
    return out;
  };
  const wideUsed = new Set<string>();
  const wide = {
    mosaic: take(wideUsed, mosaicPool, mosaicLimit),
    tonight: take(wideUsed, input.tonight, columnLimit),
    tomorrow: take(wideUsed, input.tomorrow, columnLimit),
    weekend: take(wideUsed, input.weekend, columnLimit),
    rails: input.rails.map((rail) => take(wideUsed, rail, 12)),
  };
  const narrowUsed = new Set<string>();
  const mosaic = take(narrowUsed, mosaicPool, mosaicLimit);
  const tonight = take(narrowUsed, input.tonight, columnLimit);
  const tonightExtra = take(narrowUsed, input.tomorrow, Math.max(0, columnLimit - tonight.length));
  const narrow = {
    mosaic,
    tonight,
    tonightExtra,
    tomorrow: take(narrowUsed, input.tomorrow, columnLimit),
    weekend: take(narrowUsed, input.weekend, columnLimit),
    rails: input.rails.map((rail) => take(narrowUsed, rail, 12)),
  };
  return { wide, narrow };
}
