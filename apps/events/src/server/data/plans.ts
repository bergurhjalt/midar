import "server-only";
import { randomBytes } from "node:crypto";
import { events, getDb, planEvents, plans } from "@midar/db";
import { asc, eq, inArray } from "drizzle-orm";
import { getEventsByIds, type EventSummary } from "./events";

export const PLAN_MAX = 5;
const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz"; // no 0/o, 1/l/i: readable aloud and in a text message

function code(len = 8): string {
  const bytes = randomBytes(len);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/** Stores 1 to 5 existing events, in the given order, under a new short code. */
export async function createPlan(eventIds: string[], title?: string): Promise<string | null> {
  const ids = [...new Set(eventIds)].slice(0, PLAN_MAX);
  if (ids.length === 0) return null;
  const db = getDb();
  const found = await db.select({ id: events.id }).from(events).where(inArray(events.id, ids));
  const ok = ids.filter((id) => found.some((f) => f.id === id));
  if (ok.length === 0) return null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const id = code();
    const inserted = await db.insert(plans).values({ id, title: title?.trim().slice(0, 80) || null }).onConflictDoNothing().returning({ id: plans.id });
    if (!inserted.length) continue;
    await db.insert(planEvents).values(ok.map((eventId, position) => ({ planId: id, eventId, position })));
    return id;
  }
  return null;
}

export async function getPlan(id: string, now = new Date()): Promise<{ id: string; title: string | null; createdAt: Date; events: EventSummary[] } | null> {
  if (!/^[a-z0-9]{6,12}$/.test(id)) return null;
  const db = getDb();
  const [plan] = await db.select().from(plans).where(eq(plans.id, id)).limit(1);
  if (!plan) return null;
  const rows = await db.select({ eventId: planEvents.eventId }).from(planEvents).where(eq(planEvents.planId, id)).orderBy(asc(planEvents.position));
  const order = new Map(rows.map((r, i) => [r.eventId, i]));
  const items = await getEventsByIds(rows.map((r) => r.eventId), now);
  return { ...plan, events: items.sort((a, b) => order.get(a.id)! - order.get(b.id)!) };
}
