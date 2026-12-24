import type { ContentPolicy } from "./adapters/types";
import { categorize } from "./categories";
import type { IngestEvent } from "./types";

/**
 * Content rights. Organizer and venue sources (ticketing, municipal calendars, the venue's own
 * site) publish their descriptions and images to be spread, so we keep them. Editorial and
 * aggregator sources (a magazine, regional tourism offices) wrote the text themselves, so from
 * those we keep facts plus the image the listing itself publishes. The site renders its own
 * one-line summary from the facts. A venue photo is never stored as the event image.
 */
export function applyContentPolicy(ev: IngestEvent, policy: ContentPolicy): IngestEvent {
  // Categories are decided first, while the description is still available to read keywords from.
  const categories = categorize({ categories: ev.categories, title: ev.title, venueName: ev.venue?.name, description: ev.description });
  if (policy === "full") return { ...ev, categories };
  return { ...ev, categories, description: undefined, raw: stripEditorial(ev.raw) };
}

const EDITORIAL_KEYS = new Set(["description", "content", "excerpt", "body", "text", "details"]);

/** Removes text and image fields from a raw payload, at any depth, keeping dates, places and ids. */
export function stripEditorial(raw: unknown): unknown {
  if (Array.isArray(raw)) return raw.map(stripEditorial);
  if (raw && typeof raw === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (!EDITORIAL_KEYS.has(k)) out[k] = stripEditorial(v);
    return out;
  }
  return raw;
}
