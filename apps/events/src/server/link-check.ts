import "server-only";
import { getDb, linkChecks } from "@midar/db";
import { sql } from "drizzle-orm";
import { probeLink, type LinkProbe } from "@/lib/link-probe";

export { probeLink, type LinkProbe };

export type LinkKind = "booking" | "image";

/** When each URL of a kind was last checked (epoch ms); unchecked URLs are absent. */
export async function lastChecked(kind: LinkKind): Promise<Map<string, number>> {
  const r = await getDb().execute<{ url: string; checked_at: string }>(sql`select url, checked_at::text from link_checks where kind = ${kind}`);
  return new Map(r.rows.map((row) => [row.url, new Date(row.checked_at).getTime()]));
}

export async function recordCheck(kind: LinkKind, url: string, probe: LinkProbe): Promise<void> {
  await getDb()
    .insert(linkChecks)
    .values({ url, kind, status: probe.status, ok: probe.ok })
    .onConflictDoUpdate({ target: linkChecks.url, set: { kind, status: probe.status, ok: probe.ok, checkedAt: sql`now()` } });
}
