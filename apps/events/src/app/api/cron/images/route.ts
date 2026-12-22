import type { NextRequest } from "next/server";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { and, eq, sql } from "drizzle-orm";
import { getDb, images } from "@midar/db";
import { enrichImages } from "@midar/ingest";
import { cronGuard } from "@/server/cron";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Weekly recheck. A stored picture whose source no longer answers is dropped. */
export async function GET(req: NextRequest) {
  const denied = cronGuard(req);
  if (denied) return denied;
  const removed = new Set(
    (await readFile(join(process.cwd(), "../../docs/image-removals.txt"), "utf8").catch(() => ""))
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#")),
  );
  const db = getDb();
  const rows = await db.select({ id: images.id, sourceUrl: images.sourceUrl }).from(images).where(eq(images.status, "ok")).limit(40);
  const dropped: string[] = [];
  for (const row of rows) {
    if (removed.has(row.sourceUrl)) {
      await db.update(images).set({ status: "failed", error: "takedown" }).where(eq(images.id, row.id));
      dropped.push(row.sourceUrl);
      continue;
    }
    const res = await fetch(row.sourceUrl, { method: "HEAD", redirect: "follow", headers: { "user-agent": "midar-quality/1.0" } }).catch(() => null);
    if (!res || res.status >= 400) {
      await db.update(images).set({ status: "failed", error: `dead ${res?.status ?? 0}` }).where(and(eq(images.id, row.id), sql`true`));
      dropped.push(row.sourceUrl);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  const stored = await enrichImages(db, { limit: 40, deadline: Date.now() + 240_000 });
  return Response.json({ ok: true, checked: rows.length, dropped, stored });
}
