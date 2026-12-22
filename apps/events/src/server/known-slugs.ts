import { events, festivals, getDb, plans, venues } from "@midar/db";
import { and, eq, ne } from "drizzle-orm";
import { hideSeedEvents } from "@/lib/seed";
import { filmSlug, listFilms } from "@/server/data/films";

/**
 * Slugs that have a page, so the proxy can answer an unknown one with a real 404 before the page
 * starts streaming (a streamed page has already sent 200 when it calls notFound()). Each set is
 * held in memory for five minutes. A slug that is not in the set reloads it first, at most every
 * 30 seconds, so a page created a moment ago is never turned away for long.
 */
export type SlugKind = "event" | "venue" | "festival" | "film" | "plan";

const TTL_MS = 5 * 60_000;
const MISS_RELOAD_MS = 30_000;

type Entry = { at: number; set: Set<string> };
const cache = new Map<Exclude<SlugKind, "plan">, Entry>();
const loading = new Map<Exclude<SlugKind, "plan">, Promise<Set<string>>>();

async function load(kind: Exclude<SlugKind, "plan">): Promise<Set<string>> {
  const db = getDb();
  switch (kind) {
    case "event": {
      // Every event the page can show, cancelled or past included: those pages still answer 200.
      const rows = await db.select({ slug: events.slug }).from(events).where(hideSeedEvents() ? eq(events.isSeed, false) : undefined);
      return new Set(rows.map((r) => r.slug));
    }
    case "venue": {
      const rows = await db.select({ slug: venues.slug }).from(venues).where(and(eq(venues.isPlaceholder, false), ne(venues.slug, "")));
      return new Set(rows.map((r) => r.slug));
    }
    case "festival": {
      const rows = await db.select({ slug: festivals.slug }).from(festivals);
      return new Set(rows.map((r) => r.slug));
    }
    case "film": {
      // The same match as getFilm(): the key, its slug, or an alias and its slug.
      const films = await listFilms({});
      return new Set(films.flatMap((f) => [f.key, filmSlug(f.key), ...f.aliases, ...f.aliases.map(filmSlug)]));
    }
  }
}

function refresh(kind: Exclude<SlugKind, "plan">): Promise<Set<string>> {
  let pending = loading.get(kind);
  if (!pending) {
    pending = load(kind)
      .then((set) => {
        cache.set(kind, { at: Date.now(), set });
        return set;
      })
      .finally(() => loading.delete(kind));
    loading.set(kind, pending);
  }
  return pending;
}

/**
 * True when the slug has a page, false when it surely has none. Null when we cannot tell (no
 * database, or it failed): the caller then lets the page decide, as before.
 */
export async function slugExists(kind: SlugKind, slug: string): Promise<boolean | null> {
  try {
    // Shared plans are many and short-lived: one indexed lookup instead of a cached set.
    if (kind === "plan") {
      if (!/^[a-z0-9]{6,12}$/.test(slug)) return false;
      const [row] = await getDb().select({ id: plans.id }).from(plans).where(eq(plans.id, slug)).limit(1);
      return Boolean(row);
    }
    const hit = cache.get(kind);
    const set = hit && Date.now() - hit.at < TTL_MS ? hit.set : await refresh(kind);
    if (set.has(slug)) return true;
    const fresh = cache.get(kind);
    if (fresh && Date.now() - fresh.at < MISS_RELOAD_MS) return false;
    return (await refresh(kind)).has(slug);
  } catch {
    return null;
  }
}
