import "server-only";
import { getDb, linkChecks } from "@midar/db";
import { sql } from "drizzle-orm";
import { probeLink, type LinkProbe } from "@/lib/link-probe";

export { probeLink, type LinkProbe };

export type LinkKind = "booking" | "image" | "website";

/** URLs whose last check was 404 or 410. A missing table hides nothing. */
export async function goneUrls(kind: LinkKind): Promise<Set<string>> {
  try {
    const r = await getDb().execute<{ url: string }>(sql`select url from link_checks where kind = ${kind} and status in (404, 410)`);
    return new Set(r.rows.map((row) => row.url));
  } catch (error) {
    console.error("goneUrls: link_checks unavailable", error instanceof Error ? error.message : "unknown");
    return new Set();
  }
}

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
