import { mapCategories } from "../categories";
import { DAY_MS } from "../text";
import type { AdapterContext } from "./types";

/**
 * Shared bits for cinema adapters. A cinema shows each film many times a day, so every adapter
 * groups showtimes per film (per cinema) into one event with many occurrences, and only looks
 * HORIZON_DAYS ahead. Film descriptions come from detail pages that are fetched once and then
 * reused from the previous run's raw payload (`ctx.known`), so a normal run costs only the
 * listing requests.
 */

export const CINEMA_HORIZON_DAYS = 14;
export const MAX_DETAIL_PER_RUN = 40;

export function inCinemaHorizon(d: Date, now: Date): boolean {
  return d.getTime() >= now.getTime() - 30 * 60_000 && d.getTime() < now.getTime() + CINEMA_HORIZON_DAYS * DAY_MS;
}

/** Kvikmyndir first; a children's film or a concert film may get a second category from its labels. */
export function cinemaCategories(labels: Array<string | undefined>): { slug: string; name: string }[] {
  // Tónlist only for concert films and live viewings; a keyword hit in a film title ("Rocky") is noise.
  const concert = labels.some((l) => l && /\b(live|concert|tónleik|tour|viewing)\b/i.test(l));
  const extra = mapCategories(labels, 3).filter((c) => c.slug === "fjolskyldan" || c.slug === "hatidir" || (concert && c.slug === "tonlist"));
  return [{ slug: "kvikmyndir", name: "Bíó" }, ...extra].slice(0, 3);
}

/**
 * Returns the cached detail payload for `id` from the previous run, or fetches it with `load`
 * while the per-run budget and the deadline allow. `undefined` when neither is available.
 */
export function detailCache<T>(ctx: AdapterContext, field: string) {
  let fetched = 0;
  return async (id: string, load: () => Promise<T | undefined>): Promise<T | undefined> => {
    const raw = ctx.known.get(id)?.raw as Record<string, unknown> | null | undefined;
    const cached = raw?.[field] as T | undefined;
    if (cached !== undefined && cached !== null) return cached;
    if (fetched >= MAX_DETAIL_PER_RUN || Date.now() > ctx.deadline - 20_000) return undefined;
    fetched++;
    try {
      return await load();
    } catch (err) {
      ctx.log(`detail fetch failed for ${id}: ${err instanceof Error ? err.message : String(err)}`);
      return undefined;
    }
  };
}
