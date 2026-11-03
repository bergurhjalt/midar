import "server-only";
import { events, getDb, savedEvents } from "@midar/db";
import { and, desc, eq } from "drizzle-orm";
import { getEventsByIds, type EventSummary } from "./events";

export async function listSavedIds(deviceId: string): Promise<string[]> {
  const rows = await getDb()
    .select({ id: savedEvents.eventId })
    .from(savedEvents)
    .where(eq(savedEvents.deviceId, deviceId))
    .orderBy(desc(savedEvents.createdAt));
  return rows.map((r) => r.id);
}

/** Saved events, upcoming first (by next start), then past ones. */
export async function listSavedEvents(deviceId: string, now = new Date()): Promise<EventSummary[]> {
  const ids = await listSavedIds(deviceId);
  const items = await getEventsByIds(ids, now);
  const t = now.getTime();
  return items.sort((a, b) => {
    const pa = a.nextStart.getTime() < t;
    const pb = b.nextStart.getTime() < t;
    return pa === pb ? a.nextStart.getTime() - b.nextStart.getTime() : pa ? 1 : -1;
  });
}

/** Returns false when the event doesn't exist. Saving twice is a no-op. */
export async function saveEvent(deviceId: string, eventId: string): Promise<boolean> {
  const db = getDb();
  const [exists] = await db.select({ id: events.id }).from(events).where(eq(events.id, eventId)).limit(1);
  if (!exists) return false;
  await db.insert(savedEvents).values({ deviceId, eventId }).onConflictDoNothing();
  return true;
}

export async function unsaveEvent(deviceId: string, eventId: string): Promise<void> {
  await getDb()
    .delete(savedEvents)
    .where(and(eq(savedEvents.deviceId, deviceId), eq(savedEvents.eventId, eventId)));
}
