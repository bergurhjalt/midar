import { mapCategories } from "../categories";
import { clockTime, decodeEntities, FREE_RE, isoDate, parseReykjavikIso, publishedSlots, stripHtml, truncate, type PublishedSlot } from "../text";
import type { IngestEvent, IngestOccurrence, IngestStatus, IngestVenue } from "../types";
import type { Adapter, AdapterContext } from "./types";

/**
 * The Reykjavík Grapevine's events listing (English, nationwide, lots of free gallery, bar and
 * community events that no ticketing site carries). The WordPress REST routes for events need
 * authentication, but every event page embeds a schema.org Event in JSON-LD with venue address
 * and coordinates. The list page gives ids; detail pages are fetched only for new events or
 * ones whose list entry changed, capped per run, 1 request per second. Unchanged events are
 * re-emitted from the JSON-LD stored on their source row.
 *
 * Showings come from the list page, which has one row per showing ("Friday, January 8 · 20:00–22:00").
 * The JSON-LD only gives the first start and the last end of a series, so it is never expanded into
 * daily showings: a row with a date range and no single day is a run (see publishedSlots).
 */

const BASE = "https://grapevine.is";
const LIST = `${BASE}/events/`;
const MAX_DETAIL_PER_RUN = Number(process.env.INGEST_GRAPEVINE_MAX_DETAIL ?? 60);

type LdPlace = { "@type"?: string; name?: string; address?: { streetAddress?: string; postalCode?: string; addressLocality?: string } | string; geo?: { latitude?: number | string; longitude?: number | string } };
type LdEvent = {
  "@type"?: string | string[];
  name?: string;
  description?: string;
  url?: string;
  image?: string | { url?: string } | Array<string | { url?: string }>;
  startDate?: string;
  endDate?: string;
  eventStatus?: string;
  location?: LdPlace | LdPlace[];
  offers?: { price?: string | number; lowPrice?: string | number; highPrice?: string | number; url?: string } | Array<{ price?: string | number; lowPrice?: string | number; highPrice?: string | number; url?: string }>;
  isAccessibleForFree?: boolean;
};

/** One event on the list page; `metas` holds the date line of every row (one per showing). */
type ListEntry = { id: string; href: string; title: string; meta: string; metas: string[]; location: string };
type Raw = { meta: string; ld: LdEvent };

export function parseList(html: string): ListEntry[] {
  const byId = new Map<string, ListEntry>();
  for (const m of html.matchAll(/<article class="infl-events-list__row"[^>]*data-event-id="(\d+)"[^>]*>([\s\S]*?)<\/article>/g)) {
    const id = m[1]!;
    const body = m[2]!;
    const meta = stripHtml(/class="infl-events-list__meta">([\s\S]*?)<\/div>/.exec(body)?.[1] ?? "");
    const known = byId.get(id);
    if (known) {
      if (meta && !known.metas.includes(meta)) {
        known.metas.push(meta);
        known.meta = known.metas.join(" | ");
      }
      continue;
    }
    const link = /class="infl-events-list__title">\s*<a href="([^"]+)">([\s\S]*?)<\/a>/.exec(body);
    if (!link) continue;
    byId.set(id, {
      id,
      href: link[1]!,
      title: decodeEntities(stripHtml(link[2]!)),
      meta,
      metas: meta ? [meta] : [],
      location: stripHtml(/class="infl-events-list__location">([\s\S]*?)<\/div>/.exec(body)?.[1] ?? ""),
    });
  }
  return [...byId.values()];
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const META_RE = /^(?:[a-z]+,\s*)?([a-z]+)\s+(\d{1,2})(?:\s*[–—-]\s*(?:[a-z]+,\s*)?([a-z]+)\s+(\d{1,2}))?(?:\s*(?:·|&middot;)\s*(\d{1,2}:\d{2})(?:\s*[–—-]\s*(\d{1,2}:\d{2}))?)?$/i;

/**
 * The list's date line carries no year. The year is the one that puts the day inside the JSON-LD's
 * first-to-last range when there is one, otherwise the one nearest to now, no more than two days back.
 */
function dayWithYear(month: number, day: number, now: Date, range?: { from: Date; to: Date }): string {
  const y = now.getUTCFullYear();
  const options = [y - 1, y, y + 1].map((year) => new Date(Date.UTC(year, month, day)));
  const slack = 2 * 86_400_000;
  const inRange = range ? options.find((d) => d.getTime() >= range.from.getTime() - slack && d.getTime() <= range.to.getTime() + slack) : undefined;
  const ahead = options.find((d) => d.getTime() >= now.getTime() - slack);
  return isoDate(inRange ?? ahead ?? options[1]!);
}

/** The showings one list row publishes: a day with or without a time, or a run of days. */
export function metaSlots(meta: string, now: Date, range?: { from: Date; to: Date }): PublishedSlot[] {
  const m = META_RE.exec(meta.replace(/\s+/g, " ").trim());
  if (!m) return [];
  const month = MONTHS.indexOf(m[1]!.toLowerCase());
  if (month < 0) return [];
  const startDay = dayWithYear(month, Number(m[2]), now, range);
  let endDay: string | undefined;
  if (m[3]) {
    const endMonth = MONTHS.indexOf(m[3].toLowerCase());
    if (endMonth < 0) return [];
    // The end is the first such day on or after the start.
    const start = new Date(`${startDay}T00:00:00Z`);
    const sameYear = new Date(Date.UTC(start.getUTCFullYear(), endMonth, Number(m[4])));
    endDay = isoDate(sameYear >= start ? sameYear : new Date(Date.UTC(start.getUTCFullYear() + 1, endMonth, Number(m[4]))));
  }
  return publishedSlots({ startDay, endDay, startTime: m[5], endTime: m[6] }, { from: now });
}

/**
 * Showings for one event: every list row's date line, or, when the list gave none we can read, the
 * JSON-LD's single day. A multi-day JSON-LD range becomes a run, never daily clock times.
 */
export function grapevineSlots(metas: string[], ld: Pick<LdEvent, "startDate" | "endDate">, now: Date): PublishedSlot[] {
  const start = parseReykjavikIso(ld.startDate);
  const endRaw = parseReykjavikIso(ld.endDate);
  const end = endRaw && start && endRaw >= start ? endRaw : start;
  const range = start && end ? { from: new Date(`${isoDate(start)}T00:00:00Z`), to: end } : undefined;
  const fromList = new Map<number, PublishedSlot>();
  for (const meta of metas) for (const slot of metaSlots(meta, now, range)) if (!fromList.has(slot.startsAt.getTime())) fromList.set(slot.startsAt.getTime(), slot);
  if (fromList.size) return [...fromList.values()].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  if (!start || !end) return [];
  // Grapevine writes T00:00 for a listing without a time (its list row then shows no time either).
  const timeOf = (d: Date) => clockTime(d.toISOString().slice(11, 16));
  const untimed = timeOf(start) === "00:00" && timeOf(end) === "00:00";
  return publishedSlots(
    { startDay: isoDate(start), endDay: isoDate(end), startTime: untimed ? undefined : timeOf(start), endTime: untimed || end.getTime() === start.getTime() ? undefined : timeOf(end) },
    { from: now },
  );
}

function findEventLd(html: string): LdEvent | undefined {
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(m[1]!);
    } catch {
      continue;
    }
    const nodes: unknown[] = Array.isArray(parsed) ? parsed : [parsed, ...((parsed as { "@graph"?: unknown[] })["@graph"] ?? [])];
    for (const n of nodes) {
      const t = (n as LdEvent)?.["@type"];
      if (t === "Event" || (Array.isArray(t) && t.includes("Event")) || (typeof t === "string" && /Event$/.test(t))) return n as LdEvent;
    }
  }
  return undefined;
}

function imageUrl(img: LdEvent["image"]): string | undefined {
  const first = Array.isArray(img) ? img[0] : img;
  if (typeof first === "string") return first;
  return first?.url;
}

function num(v: unknown): number | undefined {
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const n = Number(v.replace(/[^\d.]/g, ""));
    return Number.isFinite(n) ? Math.round(n) : undefined;
  }
  return undefined;
}

export function toEvent(entry: ListEntry, ld: LdEvent, now: Date): IngestEvent | undefined {
  const slots = grapevineSlots(entry.metas, ld, now).filter((s) => (s.endsAt ?? s.startsAt).getTime() >= now.getTime() - 86_400_000);
  if (slots.length === 0) return undefined;
  const place = Array.isArray(ld.location) ? ld.location[0] : ld.location;
  let venue: IngestVenue | undefined;
  if (place?.name) {
    const addr = typeof place.address === "object" ? place.address : undefined;
    venue = {
      name: decodeEntities(place.name),
      address: addr?.streetAddress || (typeof place.address === "string" ? place.address : undefined),
      postalCode: addr?.postalCode || undefined,
      city: addr?.addressLocality || undefined,
      lat: num(place.geo?.latitude),
      lng: num(place.geo?.longitude),
    };
    if (venue.lat !== undefined && Math.abs(venue.lat) > 90) venue.lat = undefined;
    if (venue.lng !== undefined && Math.abs(venue.lng) > 180) venue.lng = undefined;
    // num() rounds; keep full precision for coordinates.
    const lat = Number(place.geo?.latitude);
    const lng = Number(place.geo?.longitude);
    venue.lat = Number.isFinite(lat) && Math.abs(lat) <= 90 ? lat : undefined;
    venue.lng = Number.isFinite(lng) && Math.abs(lng) <= 180 ? lng : undefined;
  } else if (entry.location) {
    venue = { name: entry.location };
  }
  const offer = Array.isArray(ld.offers) ? ld.offers[0] : ld.offers;
  const priceMin = num(offer?.lowPrice ?? offer?.price);
  const priceMax = num(offer?.highPrice ?? offer?.price);
  const description = ld.description ? decodeEntities(stripHtml(ld.description)) : undefined;
  const free = ld.isAccessibleForFree === true || priceMin === 0 || FREE_RE.test(description ?? "");
  let status: IngestStatus | undefined;
  if (/EventCancelled/.test(ld.eventStatus ?? "")) status = "cancelled";
  else if (/EventPostponed|EventRescheduled/.test(ld.eventStatus ?? "")) status = "postponed";
  const occurrences: IngestOccurrence[] = slots.map((s) => ({ startsAt: s.startsAt, endsAt: s.endsAt, ...(s.allDay ? { allDay: true } : {}), status, priceMin, priceMax, ticketUrl: offer?.url || undefined }));
  return {
    source: grapevine.name,
    externalId: entry.id,
    title: decodeEntities(ld.name ?? entry.title).trim(),
    url: ld.url ?? entry.href,
    description: truncate(description, 4000) || undefined,
    imageUrl: imageUrl(ld.image),
    status,
    isFree: free,
    priceMin,
    priceMax,
    venue,
    categories: mapCategories([entry.title, ld.name, venue?.name]),
    occurrences,
    raw: { meta: entry.meta, ld: { ...ld, description: undefined, image: undefined } } satisfies Raw,
  };
}

export async function* fetchGrapevine(ctx: AdapterContext): AsyncGenerator<IngestEvent> {
  const entries = parseList(await ctx.http.getText(LIST));
  ctx.log(`${entries.length} entries on the list page`);
  if (entries.length === 0) throw new Error("grapevine.is list page had no events (markup changed?)");

  let detailFetches = 0;
  let reused = 0;
  let yielded = 0;
  let skippedNew = 0;
  for (const entry of entries) {
    const known = ctx.known.get(entry.id);
    const raw = known?.raw as Partial<Raw> | null | undefined;
    let ld: LdEvent | undefined;
    const unchanged = raw?.ld && raw.meta === entry.meta;
    if (unchanged) {
      ld = raw!.ld;
      reused++;
    } else if (detailFetches < MAX_DETAIL_PER_RUN && Date.now() < ctx.deadline - 5000) {
      detailFetches++;
      try {
        ld = findEventLd(await ctx.http.getText(entry.href));
        if (!ld) ctx.log(`no Event JSON-LD on ${entry.href}`);
      } catch (err) {
        ctx.log(`detail fetch failed for ${entry.href}: ${err instanceof Error ? err.message : String(err)}`);
      }
      if (!ld && raw?.ld) ld = raw.ld; // keep the previous version alive
    } else if (raw?.ld) {
      ld = raw.ld; // out of budget for this run: keep what we have
    } else {
      skippedNew++;
      continue;
    }
    if (!ld) continue;
    const ev = toEvent(entry, ld, ctx.now);
    if (!ev) continue;
    yielded++;
    yield ev;
    if (ctx.limit && yielded >= ctx.limit) return;
  }
  ctx.log(`${detailFetches} detail page(s) fetched, ${reused} reused from previous runs${skippedNew ? `, ${skippedNew} new event(s) left for the next run` : ""}`);
}

export const grapevine: Adapter = {
  name: "grapevine.is",
  label: "Reykjavík Grapevine",
  homepage: LIST,
  method: "jsonld",
  contentPolicy: "facts",
  family: "reykjavik-listings",
  policyReason: "Ritstýrt tímarit: textar og myndir eru ritstjórnarefni. Aðeins staðreyndir og tengill.",
  description: "Viðburðalisti Grapevine á ensku: gallerí, barir, tónleikar og samfélagsviðburðir um allt land. schema.org Event af hverri síðu, að hámarki 60 nýjar á keyrslu.",
  expectedEvents: "150–200 viðburðir",
  fetch: fetchGrapevine,
};
