import type { NextRequest } from "next/server";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { eq, sql } from "drizzle-orm";
import { getDb, images } from "@midar/db";
import { enrichImages } from "@midar/ingest";
import { isGone } from "@/lib/link-probe";
import { cronGuard } from "@/server/cron";
import { probeLink, recordCheck } from "@/server/link-check";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Source checks get at most this long; storing new pictures gets what is left. */
const CHECK_BUDGET_MS = 90_000;
/** Everything must be done by then, well inside maxDuration. */
const TOTAL_BUDGET_MS = 270_000;
const BATCH = 40;

/**
 * Weekly recheck. A stored picture whose source is gone (404 or 410) is dropped; a CDN that refuses HEAD
 * is asked with a ranged GET instead, and a timeout or a block does not count as gone. Sources are
 * checked oldest first (link_checks) so each run carries on where the last one stopped, then new
 * pictures are stored with the time that remains.
 */
export async function GET(req: NextRequest) {
  const denied = cronGuard(req);
  if (denied) return denied;
  const started = Date.now();
  const removed = new Set(
    (await readFile(join(process.cwd(), "../../docs/image-removals.txt"), "utf8").catch(() => ""))
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#")),
  );
  const db = getDb();
  const rows = await db.execute<{ id: string; source_url: string }>(sql`
    select i.id, i.source_url from images i
    left join link_checks c on c.url = i.source_url and c.kind = 'image'
    where i.status = 'ok'
    order by c.checked_at asc nulls first
    limit ${BATCH}`);
  const dropped: string[] = [];
  let checked = 0;
  for (const row of rows.rows) {
    if (Date.now() - started > CHECK_BUDGET_MS) break;
    if (removed.has(row.source_url)) {
      await db.update(images).set({ status: "failed", error: "takedown" }).where(eq(images.id, row.id));
      dropped.push(row.source_url);
      continue;
    }
    const probe = await probeLink(row.source_url);
    await recordCheck("image", row.source_url, probe);
    checked++;
    if (isGone(probe)) {
      await db.update(images).set({ status: "failed", error: `dead ${probe.status}` }).where(eq(images.id, row.id));
      dropped.push(row.source_url);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  const left = TOTAL_BUDGET_MS - (Date.now() - started);
  const stored = left > 20_000 ? await enrichImages(db, { limit: 40, deadline: Date.now() + left - 10_000 }) : null;
  return Response.json({ ok: true, checked, dropped, stored }, { headers: { "cache-control": "no-store" } });
}
