/**
 * Runs only against a local scratch database: TEST_DATABASE_URL=postgresql://…@127.0.0.1:…/db, migrated.
 * Without it (or with a remote URL) the suite is skipped, so it never touches a real database.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
// Types only (erased at runtime): the modules themselves load in before(), after DATABASE_URL is set.
import type { Database } from "@midar/db";
import type { sql as Sql } from "drizzle-orm";
import type { mergeEvents as MergeEvents } from "./dedupe";
import type { startIngestRun as StartIngestRun } from "./run";

const url = process.env.TEST_DATABASE_URL;
const local = Boolean(url && /@(127\.0\.0\.1|localhost)(:\d+)?\//.test(url));
if (local) process.env.DATABASE_URL = url;

describe("a merged event from two sources", { skip: local ? false : "TEST_DATABASE_URL (local) not set" }, () => {
  let db: Database;
  let sql: typeof Sql;
  let startIngestRun: typeof StartIngestRun;
  let mergeEvents: typeof MergeEvents;

  const t1 = new Date("2031-03-01T20:00:00Z");
  const t2 = new Date("2031-03-02T20:00:00Z");
  const t3 = new Date("2031-03-03T20:00:00Z");
  const harpa = { name: "Harpa prófun", address: "Austurbakki 2", city: "Reykjavík", lat: 64.1504, lng: -21.9325 };
  let keepId = "";

  const statusAt = async (d: Date) => {
    const r = await db.execute<{ status: string }>(sql`select status from event_occurrences where event_id = ${keepId} and starts_at = ${d}`);
    return r.rows[0]?.status;
  };

  before(async () => {
    const dbm = await import("@midar/db");
    db = dbm.getDb();
    ({ sql } = await import("drizzle-orm"));
    ({ startIngestRun } = await import("./run"));
    ({ mergeEvents } = await import("./dedupe"));
    await db.execute(sql`delete from events where id in (select event_id from sources where source_name in ('test-a', 'test-b'))`);
    await db.execute(sql`delete from sources where source_name in ('test-a', 'test-b')`);
  });

  after(async () => {
    if (!db) return;
    await db.execute(sql`delete from events where id in (select event_id from sources where source_name in ('test-a', 'test-b'))`);
    await db.execute(sql`delete from sources where source_name in ('test-a', 'test-b')`);
    await (db as unknown as { $client?: { end?: () => Promise<void> } }).$client?.end?.();
  });

  it("keeps the other source's showings and never overwrites a field with null", async () => {
    const a = await startIngestRun("test-a", db);
    const ra = await a.ingest({
      source: "test-a", externalId: "1", title: "Prófunartónleikar", description: "Lýsing frá A", imageUrl: "https://a.example/mynd.jpg",
      url: "https://a.example/1", priceMin: 3000, priceMax: 5000, venue: harpa, occurrences: [{ startsAt: t1 }, { startsAt: t2 }],
    });
    await a.finish();
    const b = await startIngestRun("test-b", db);
    const rb = await b.ingest({ source: "test-b", externalId: "1", title: "Prófunartónleikar B", venue: harpa, occurrences: [{ startsAt: t2 }, { startsAt: t3 }] });
    await b.finish();
    keepId = ra.eventId;
    await mergeEvents(db, ra.eventId, rb.eventId);

    // A runs again and no longer lists t2, and sends no description, picture, link or price.
    const a2 = await startIngestRun("test-a", db);
    await a2.ingest({ source: "test-a", externalId: "1", title: "Prófunartónleikar", venue: harpa, occurrences: [{ startsAt: t1 }] });
    const summary = await a2.finish();
    assert.equal(summary.cancelledOccurrences, 0);
    assert.equal(await statusAt(t1), "scheduled");
    assert.equal(await statusAt(t2), "scheduled", "B still lists t2, so A must not cancel it");
    assert.equal(await statusAt(t3), "scheduled");

    const ev = await db.execute<{ description: string | null; image_url: string | null; url: string | null; price_min: number | null; price_max: number | null; venue_id: string | null }>(
      sql`select description, image_url, url, price_min, price_max, venue_id from events where id = ${keepId}`,
    );
    const row = ev.rows[0]!;
    assert.equal(row.description, "Lýsing frá A");
    assert.equal(row.image_url, "https://a.example/mynd.jpg");
    assert.equal(row.url, "https://a.example/1");
    assert.equal(Number(row.price_min), 3000);
    assert.equal(Number(row.price_max), 5000);
    assert.ok(row.venue_id);
  });

  it("cancels a showing once no source lists it, and only then", async () => {
    const b2 = await startIngestRun("test-b", db);
    await b2.ingest({ source: "test-b", externalId: "1", title: "Prófunartónleikar B", venue: harpa, occurrences: [{ startsAt: t3 }] });
    const summary = await b2.finish();
    assert.equal(summary.cancelledOccurrences, 1);
    assert.equal(await statusAt(t1), "scheduled", "A still lists t1");
    assert.equal(await statusAt(t2), "cancelled");
    assert.equal(await statusAt(t3), "scheduled");
  });
});
