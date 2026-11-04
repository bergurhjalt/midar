import { mapCategories } from "../categories";
import { DAY_MS, FREE_RE, isoDate, truncate } from "../text";
import type { IngestEvent, IngestOccurrence } from "../types";
import type { Adapter, AdapterContext } from "./types";

/**
 * Hvirfill is Reykjavík city's event system (museums, libraries, swimming pools, festivals,
 * everything on reykjavik.is/borgin-okkar). The city publishes it as an open REST API
 * (gagnagatt.reykjavik.is, licence "Annað (opið)"). One row per showing; `parent` groups the
 * showings of one event. We take the next HORIZON_DAYS, sorted by start, 1000 rows a page.
 */

const BASE = "https://hvirfill.reykjavik.is";
const HORIZON_DAYS = 120;
const PAGE = 1000;

type Tag = { name?: string; name_en?: string; tag?: string };
type Item = {
  id: number;
  event_id?: string;
  parent?: string | null;
  permalinkId?: string;
  language?: { is?: { title?: string; text?: string; details?: string; place?: string }; en?: { title?: string; text?: string; details?: string; place?: string } };
  title?: string;
  event_image?: string;
  event_thumbnail?: string;
  accepted?: boolean;
  active?: boolean;
  start?: string;
  end?: string;
  formatted_address?: string;
  street?: string;
  postal?: string;
  city?: string;
  location?: [number, number];
  occurrence?: string;
  tags?: string[];
  categories?: Tag[];
  types?: Tag[];
  media?: { website?: string; facebook?: string; tickets?: string };
  festivals?: unknown[];
};

function localDate(s: string | undefined): Date | undefined {
  if (!s) return undefined;
  const d = new Date(/Z|[+-]\d\d:\d\d$/.test(s) ? s : `${s}:00Z`.replace(/:00:00Z$/, ":00Z"));
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export async function* fetchHvirfill(ctx: AdapterContext): AsyncGenerator<IngestEvent> {
  const from = isoDate(ctx.now);
  const to = isoDate(new Date(ctx.now.getTime() + HORIZON_DAYS * DAY_MS));
  const items: Item[] = [];
  for (let offset = 0; offset < 20 * PAGE; offset += PAGE) {
    const page = await ctx.http.getJson<Item[]>(`${BASE}/find?f=${from}&t=${to}&sort=start&limit=${PAGE}&offset=${offset}`);
    if (!Array.isArray(page)) throw new Error("Hvirfill returned a non-array response");
    items.push(...page);
    if (page.length < PAGE) break;
  }
  ctx.log(`${items.length} showings between ${from} and ${to}`);

  const groups = new Map<string, Item[]>();
  for (const it of items) {
    // The city's own calendar app shows everything /find returns and never looks at `accepted`
    // (most rows have accepted=false), so only `active` is honoured here.
    if (it.active === false) continue;
    const key = it.parent ?? it.event_id ?? String(it.id);
    const list = groups.get(key);
    if (list) list.push(it);
    else groups.set(key, [it]);
  }
  ctx.log(`${groups.size} events after grouping by parent`);

  let yielded = 0;
  for (const [key, list] of groups) {
    list.sort((a, b) => (a.start ?? "").localeCompare(b.start ?? ""));
    const first = list[0]!;
    const is = first.language?.is;
    const en = first.language?.en;
    const title = (is?.title || first.title || en?.title || "").trim();
    if (!title) continue;
    const text = [is?.text || en?.text, is?.details || en?.details].filter((s) => s && s.trim()).join("\n\n");
    const occurrences: IngestOccurrence[] = [];
    for (const it of list) {
      const startsAt = localDate(it.start);
      if (!startsAt) continue;
      let endsAt = localDate(it.end);
      if (endsAt && endsAt <= startsAt) endsAt = undefined;
      if (endsAt && endsAt.getTime() - startsAt.getTime() > 14 * DAY_MS) endsAt = undefined; // "exhibition open until" is not a closing time
      occurrences.push({ startsAt, endsAt, ticketUrl: it.media?.tickets || undefined });
    }
    if (occurrences.length === 0) continue;
    const place = is?.place || en?.place;
    const [lat, lng] = Array.isArray(first.location) && first.location.length === 2 ? first.location : [undefined, undefined];
    const labels = [
      ...(first.categories ?? []).map((c) => c.name ?? c.tag),
      ...(first.types ?? []).map((c) => c.name ?? c.tag),
      ...(first.tags ?? []).filter((t) => !t.includes(".")),
    ];
    const ev: IngestEvent = {
      source: hvirfill.name,
      externalId: key,
      title,
      url: `https://reykjavik.is/borgin-okkar/vidburdardagatal#/event/${first.id}`,
      description: truncate(text, 4000) || undefined,
      imageUrl: first.event_image ? `${BASE}${first.event_image}` : undefined,
      isFree: FREE_RE.test(text) || (first.tags ?? []).some((t) => /ókeypis|frítt/i.test(t)),
      venue: place
        ? {
            name: place,
            address: first.street || first.formatted_address?.split(",")[0] || undefined,
            postalCode: first.postal || undefined,
            city: first.city || undefined,
            lat: typeof lat === "number" ? lat : undefined,
            lng: typeof lng === "number" ? lng : undefined,
          }
        : undefined,
      categories: mapCategories(labels),
      occurrences,
      raw: { ids: list.map((i) => i.id).slice(0, 50), parent: first.parent, tags: first.tags, website: first.media?.website },
    };
    yielded++;
    yield ev;
    if (ctx.limit && yielded >= ctx.limit) return;
  }
}

export const hvirfill: Adapter = {
  name: "hvirfill.reykjavik.is",
  label: "Hvirfill (Reykjavíkurborg)",
  homepage: "https://reykjavik.is/borgin-okkar/vidburdardagatal",
  method: "api",
  contentPolicy: "full",
  family: "reykjavik-listings",
  policyReason: "Opinbert viðburðadagatal Reykjavíkurborgar undir opnu leyfi; efnið skrá skipuleggjendur sjálfir.",
  description: "Opin forritaskil viðburðadagatals Reykjavíkurborgar: söfn, bókasöfn, hátíðir og fleira. Næstu 120 dagar í hverri keyrslu.",
  expectedEvents: "100–150 viðburðir, ~900 sýningar á 90 dögum",
  fetch: fetchHvirfill,
};
