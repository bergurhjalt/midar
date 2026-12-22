import { events, getDb, slugRedirects } from "@midar/db";
import { eq } from "drizzle-orm";

/**
 * Old event slugs from merged duplicates. The proxy answers them with a 308; the table is small,
 * so the whole map is held in memory and refreshed once a minute. A slug merged within the last
 * minute falls through to the page, which redirects permanently itself (see resolveRedirect).
 */
const TTL_MS = 60_000;
let cache: { at: number; map: Map<string, string> } | null = null;
let loading: Promise<Map<string, string>> | null = null;

async function load(): Promise<Map<string, string>> {
  const rows = await getDb().select({ from: slugRedirects.fromSlug, to: events.slug }).from(slugRedirects).innerJoin(events, eq(events.id, slugRedirects.eventId));
  return new Map(rows.map((r) => [r.from, r.to]));
}

export async function redirectMap(): Promise<Map<string, string>> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.map;
  loading ??= load()
    .then((map) => {
      cache = { at: Date.now(), map };
      return map;
    })
    .catch(() => cache?.map ?? new Map<string, string>())
    .finally(() => {
      loading = null;
    });
  return loading;
}

/** Direct lookup, for the page fallback. */
export async function resolveRedirect(slug: string): Promise<string | null> {
  const [row] = await getDb()
    .select({ to: events.slug })
    .from(slugRedirects)
    .innerJoin(events, eq(events.id, slugRedirects.eventId))
    .where(eq(slugRedirects.fromSlug, slug))
    .limit(1);
  return row?.to ?? null;
}
