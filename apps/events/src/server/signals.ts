import "server-only";
import { eventSignals, events, getDb, type SignalKind } from "@midar/db";
import { eq, sql } from "drizzle-orm";
import { hmac } from "./secret";

/** Crawlers, link previews and audits do not count. */
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|lighthouse|headless|curl|wget|python|httpclient/i;

export const isBot = (ua: string | null) => !ua || BOT.test(ua);

/**
 * The visitor key for one day: a keyed hash of the device id when the visitor has the existing
 * `midar_device` cookie (only set when someone saves), otherwise of the IP and user agent, plus
 * the date. Nothing raw is stored, and a new day gives a new hash, so rows cannot be joined into a
 * history. No new cookie, no local storage.
 */
export function visitorKey(input: { deviceId: string | null; ip: string | null; ua: string | null }, day: string): string {
  const who = input.deviceId ? `d:${input.deviceId}` : `n:${input.ip ?? ""}|${input.ua ?? ""}`;
  return hmac(`${day}|${who}`).slice(0, 22);
}

export async function recordSignal(eventId: string, kind: SignalKind, visitor: string, day: string): Promise<boolean> {
  const db = getDb();
  const [ev] = await db.select({ id: events.id }).from(events).where(eq(events.id, eventId)).limit(1);
  if (!ev) return false;
  await db.insert(eventSignals).values({ eventId, kind, visitor, day }).onConflictDoNothing();
  return true;
}

/** Keeps 30 days; the trend reads 7. Called from cron. */
export async function pruneSignals(): Promise<number> {
  const r = await getDb().execute(sql`delete from event_signals where day < current_date - 30`);
  return r.rowCount ?? 0;
}
