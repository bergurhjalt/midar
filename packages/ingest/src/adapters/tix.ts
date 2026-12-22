import { mapCategories } from "../categories";
import { parseFlight, richTextToPlain } from "../rsc";
import { normalize, parseReykjavikIso, truncate } from "../text";
import { inIceland } from "../venues";
import type { IngestEvent, IngestOccurrence, IngestVenue } from "../types";
import type { Adapter, AdapterContext } from "./types";

/**
 * tix.is (Tixly) is the main ticketing platform in Iceland; midi.is redirects to it since 2026.
 * There is no public JSON API, but the Next.js front page server-renders the whole catalogue
 * (every on-sale event group with its showings, venues with coordinates, prices, sale windows
 * and status) into the React flight payload. One request per run, parsed with rsc.ts.
 * robots.txt allows everything; the terms do not restrict reading listings.
 */

const HOME = "https://tix.is/is";

type BoEvent = {
  eventId: number;
  startDate: string;
  endDate?: string;
  venue?: string;
  hall?: string;
  status?: string;
  link?: string;
  subtitle?: string;
  categories?: string[];
  minPrice?: number;
  maxPrice?: number;
  onlineSaleStart?: string;
  onlineSaleEnd?: string;
};

type BoData = {
  boExternalId?: string;
  dateFrom?: string;
  dateTo?: string;
  priceFrom?: number;
  priceTo?: number;
  saleStarts?: string;
  isSoldOut?: boolean;
  isFreeEvent?: boolean;
  name?: string;
  subtitle?: string;
  link?: string;
  numberOfEvents?: number;
  events?: BoEvent[];
  organisation?: string;
  promoterNames?: string[];
  imageCacheKey?: number | string;
  eventImagePath?: string;
  hasEventImage?: boolean;
};

type VenueFields = {
  name?: string;
  slug?: string;
  website?: string;
  address?: string;
  coordinates?: { lat?: number; lon?: number };
  boxOfficeData?: { city?: string; zipCode?: string; address?: string };
};

type GroupFields = {
  name?: string;
  slug?: string;
  description?: unknown;
  link?: string;
  venues?: unknown[];
  boxOfficeCategories?: unknown[];
  boExternalId?: string;
  boxOfficeData?: BoData;
  heroImageMobile?: unknown;
  heroImage?: unknown;
  image?: unknown;
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function assetUrl(asset: unknown): string | undefined {
  if (!isObj(asset)) return undefined;
  const fields = isObj(asset.fields) ? asset.fields : asset;
  const file = isObj(fields.file) ? fields.file : undefined;
  let url = typeof file?.url === "string" ? file.url : typeof fields.url === "string" ? fields.url : undefined;
  if (!url) return undefined;
  if (url.startsWith("//")) url = `https:${url}`;
  if (url.includes("ctfassets.net") && !url.includes("?")) url += "?w=1600&q=75&fm=jpg";
  return url;
}

function venueFromEntry(entry: unknown): IngestVenue | undefined {
  if (!isObj(entry)) return undefined;
  const f = (isObj(entry.fields) ? entry.fields : entry) as VenueFields;
  if (!f.name) return undefined;
  const bo = f.boxOfficeData ?? {};
  return {
    name: f.name,
    address: f.address || bo.address || undefined,
    postalCode: bo.zipCode || undefined,
    city: bo.city || undefined,
    // Tix sends 0,0 for venues without a position.
    lat: inIceland(f.coordinates?.lat, f.coordinates?.lon) ? f.coordinates!.lat : undefined,
    lng: inIceland(f.coordinates?.lat, f.coordinates?.lon) ? f.coordinates!.lon : undefined,
    url: f.website || undefined,
  };
}

/** Tix dates are Reykjavík time; one without a zone must not be read in the server's zone. */
const date = (s: string | undefined): Date | undefined => parseReykjavikIso(s);

export async function* fetchTix(ctx: AdapterContext): AsyncGenerator<IngestEvent> {
  const html = await ctx.http.getText(HOME);
  const doc = parseFlight(html);
  ctx.log(`flight payload: ${doc.rows.size} rows`);

  // Collect every venue entry and every event group reachable in the payload.
  const venuesByKey = new Map<string, IngestVenue>();
  const groups = new Map<string, GroupFields>();
  doc.walk((node) => {
    if (Array.isArray(node)) return;
    const sys = node.sys;
    if (isObj(sys) && isObj(sys.contentType) && isObj(sys.contentType.sys) && sys.contentType.sys.id === "venue") {
      const v = venueFromEntry(doc.deepResolve(node, 4));
      if (v) venuesByKey.set(normalize(v.name), v);
    }
    const bo = node.boxOfficeData;
    if (isObj(bo) && Array.isArray(bo.events) && typeof node.boExternalId === "string") {
      if (!groups.has(node.boExternalId)) groups.set(node.boExternalId, node as GroupFields);
    }
  });
  ctx.log(`found ${groups.size} event groups and ${venuesByKey.size} venues`);
  if (groups.size === 0) throw new Error("tix.is payload contained no event groups (page structure changed?)");

  const cutoff = ctx.now.getTime() - 2 * 3_600_000;
  let noUpcoming = 0;
  let yielded = 0;
  for (const [boId, raw] of groups) {
    const g = doc.deepResolve<GroupFields>(raw, 6);
    const bo = g.boxOfficeData ?? {};
    const title = (g.name ?? bo.name ?? "").trim();
    const upcoming = (bo.events ?? []).filter((e) => {
      const d = date(e.startDate);
      return d && d.getTime() >= cutoff;
    });
    if (!title || upcoming.length === 0) {
      noUpcoming++;
      continue;
    }
    const mainVenue = venueFromEntry(g.venues?.[0]) ?? (upcoming[0]?.venue ? venuesByKey.get(normalize(upcoming[0].venue)) ?? { name: upcoming[0].venue } : undefined);
    const occurrences: IngestOccurrence[] = upcoming.map((e) => {
      const occ: IngestOccurrence = {
        startsAt: date(e.startDate)!,
        endsAt: date(e.endDate),
        soldOut: e.status === "SoldOut",
        priceMin: typeof e.minPrice === "number" ? e.minPrice : undefined,
        priceMax: typeof e.maxPrice === "number" ? e.maxPrice : undefined,
        ticketUrl: e.link || bo.link || g.link || undefined,
        onSaleAt: date(e.onlineSaleStart),
      };
      if (occ.endsAt && occ.endsAt <= occ.startsAt) occ.endsAt = undefined;
      if (e.venue && mainVenue && normalize(e.venue) !== normalize(mainVenue.name)) {
        occ.venue = venuesByKey.get(normalize(e.venue)) ?? { name: e.venue };
      }
      return occ;
    });
    const categoryLabels = [
      ...(g.boxOfficeCategories ?? []).map((c) => (isObj(c) && isObj(c.fields) && typeof c.fields.name === "string" ? c.fields.name : undefined)),
      ...upcoming.flatMap((e) => e.categories ?? []),
    ];
    const ev: IngestEvent = {
      source: tix.name,
      externalId: boId,
      title,
      url: g.link || bo.link || undefined,
      description: truncate([bo.subtitle, richTextToPlain(g.description)].filter((s) => s && s.trim()).join("\n\n"), 4000) || undefined,
      imageUrl: bo.eventImagePath && bo.hasEventImage !== false ? `${bo.eventImagePath}${bo.imageCacheKey && !bo.eventImagePath.includes("?") ? `?cacheKey=${bo.imageCacheKey}` : ""}` : (assetUrl(g.heroImage) ?? assetUrl(g.image)),
      organizer: bo.promoterNames?.[0] ? { name: bo.promoterNames[0] } : bo.organisation ? { name: bo.organisation } : undefined,
      isFree: bo.isFreeEvent === true,
      priceMin: typeof bo.priceFrom === "number" ? bo.priceFrom : undefined,
      priceMax: typeof bo.priceTo === "number" ? bo.priceTo : undefined,
      venue: mainVenue,
      categories: mapCategories(categoryLabels),
      occurrences,
      raw: { boExternalId: boId, slug: g.slug, numberOfEvents: bo.numberOfEvents, dateFrom: bo.dateFrom, dateTo: bo.dateTo, categories: [...new Set(categoryLabels.filter(Boolean))] },
    };
    yielded++;
    yield ev;
    if (ctx.limit && yielded >= ctx.limit) return;
  }
  ctx.log(`${noUpcoming} group(s) had no upcoming showing and were skipped`);
}

export const tix: Adapter = {
  name: "tix.is",
  label: "Tix",
  homepage: "https://tix.is",
  method: "rsc",
  contentPolicy: "full",
  policyReason: "Miðasölukerfi: lýsingar og myndir koma frá skipuleggjendum til kynningar.",
  description: "Miðasölukerfi landsins (midi.is sameinaðist Tix). Allur vörulistinn er í gögnum forsíðunnar; eitt kall á keyrslu.",
  expectedEvents: "300–400 viðburðir, ~1000 sýningar",
  fetch: fetchTix,
};
