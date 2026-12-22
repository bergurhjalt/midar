import { mapCategories } from "../categories";
import { DAY_MS, decodeEntities, FREE_RE, isoDate, parsePriceIsk, publishedSlots, stripHtml, truncate } from "../text";
import type { IngestEvent, IngestOccurrence, IngestVenue } from "../types";
import type { Adapter, AdapterContext } from "./types";

/**
 * menning.kopavogur.is: Kópavogur's culture houses (Salurinn, Gerðarsafn, Bókasafn Kópavogs,
 * Náttúrufræðistofa, Héraðsskjalasafn). WordPress with an `event` post type whose ACF fields
 * (start_date, start_time, end_date, end_time, price, location, action_button_link) are in the
 * public REST API, and a `cultural_house` taxonomy that carries each house's address.
 * Events are published roughly in date order, so a few newest-first pages cover the future.
 */

const BASE = "https://menning.kopavogur.is";
const PER_PAGE = 50;
const MAX_PAGES = 10;
/** The REST API is slow; leave out post content (we use the excerpt) and embed only media and terms. */
const FIELDS = "_fields=id,link,title,excerpt,acf,featured_media,cultural_house,event_category,event_umbrella,_links,_embedded&_embed=wp:featuredmedia,wp:term";
const LOOKBACK_DAYS = 14;

type Term = { id: number; name: string; taxonomy: string; acf?: { addresses?: { address?: string }[] | false; website?: string; admission_free?: boolean } };
type Media = { source_url?: string };
type Post = {
  id: number;
  link: string;
  title: { rendered: string };
  excerpt?: { rendered: string };
  acf?: {
    short_title?: string;
    location?: string;
    event_type?: string;
    price?: string;
    start_date?: string;
    start_time?: string;
    end_date?: string;
    end_time?: string;
    all_day_event?: boolean;
    action_button_text?: string;
    action_button_link?: string;
  };
  _embedded?: { "wp:featuredmedia"?: Media[]; "wp:term"?: Term[][] };
};

/** "Hamraborg 6a, 200 Kópavogi" → parts. */
function parseAddress(s: string | undefined): Pick<IngestVenue, "address" | "postalCode" | "city"> {
  if (!s) return {};
  const m = /^(.*?),\s*(\d{3})\s+(.+)$/.exec(s.trim());
  if (!m) return { address: s.trim() };
  const city = m[3]!.trim().replace(/^Kópavogi$/i, "Kópavogur");
  return { address: m[1]!.trim(), postalCode: m[2], city };
}

export async function* fetchKopavogur(ctx: AdapterContext): AsyncGenerator<IngestEvent> {
  const houses = await ctx.http.getJson<Term[]>(`${BASE}/wp-json/wp/v2/cultural_house?per_page=50`);
  const houseById = new Map(houses.map((h) => [h.id, h]));
  const today = isoDate(ctx.now);
  const floor = isoDate(new Date(ctx.now.getTime() - LOOKBACK_DAYS * DAY_MS));

  let yielded = 0;
  for (let page = 1; page <= MAX_PAGES; page++) {
    let posts: Post[];
    try {
      posts = await ctx.http.getJson<Post[]>(`${BASE}/wp-json/wp/v2/event?per_page=${PER_PAGE}&page=${page}&orderby=date&order=desc&${FIELDS}`);
    } catch (err) {
      if (page > 1 && err instanceof Error && /HTTP 400/.test(err.message)) break; // past the last page
      throw err;
    }
    if (!Array.isArray(posts) || posts.length === 0) break;
    let stale = 0;
    for (const p of posts) {
      const a = p.acf ?? {};
      const startDay = a.start_date;
      const endDay = a.end_date || startDay;
      if (!startDay || !/^\d{4}-\d{2}-\d{2}$/.test(startDay)) continue;
      if ((endDay ?? startDay) < floor) {
        stale++;
        continue;
      }
      if ((endDay ?? startDay) < today && startDay < today) continue;
      // all_day_event is the source saying there is no clock time; a range of days is a run (publishedSlots).
      const slots = publishedSlots(
        { startDay, endDay: endDay && /^\d{4}-\d{2}-\d{2}$/.test(endDay) ? endDay : undefined, startTime: a.all_day_event ? undefined : a.start_time, endTime: a.all_day_event ? undefined : a.end_time },
        { from: ctx.now },
      );
      if (slots.length === 0) continue;

      const terms = (p._embedded?.["wp:term"] ?? []).flat();
      const house = terms.find((t) => t.taxonomy === "cultural_house");
      const houseFull = house ? houseById.get(house.id) : undefined;
      const addresses = houseFull?.acf?.addresses;
      const addr = parseAddress(Array.isArray(addresses) ? addresses[0]?.address : undefined);
      const venue: IngestVenue | undefined = house
        ? { name: decodeEntities(house.name), ...addr, city: addr.city ?? "Kópavogur", url: houseFull?.acf?.website || undefined }
        : a.location
          ? { name: a.location, city: "Kópavogur" }
          : undefined;

      const text = stripHtml(p.excerpt?.rendered ?? "").replace(/\s*\[&hellip;\]|\s*\[…\]|\s*…$/g, "");
      const price = parsePriceIsk(a.price);
      const free = (price && price[1] === 0) || houseFull?.acf?.admission_free === true || FREE_RE.test(a.price ?? "") || (!a.price && FREE_RE.test(text));
      const ticketUrl = a.action_button_link && /tix\.is|midi\.is|checkout|mida|ticket/i.test(`${a.action_button_link} ${a.action_button_text ?? ""}`) ? a.action_button_link : undefined;
      const occurrences: IngestOccurrence[] = slots.map((s) => ({
        startsAt: s.startsAt,
        endsAt: s.endsAt,
        ...(s.allDay ? { allDay: true } : {}),
        ticketUrl,
        priceMin: price?.[0],
        priceMax: price?.[1],
      }));
      const labels = [...terms.filter((t) => t.taxonomy === "event_category" || t.taxonomy === "event_umbrella").map((t) => decodeEntities(t.name)), house?.name];
      const ev: IngestEvent = {
        source: kopavogur.name,
        externalId: String(p.id),
        title: decodeEntities(p.title.rendered).trim(),
        url: p.link,
        description: truncate(text, 4000) || undefined,
        imageUrl: p._embedded?.["wp:featuredmedia"]?.[0]?.source_url || undefined,
        isFree: Boolean(free),
        priceMin: price?.[0],
        priceMax: price?.[1],
        venue,
        categories: mapCategories(labels),
        occurrences,
        raw: { id: p.id, acf: { start_date: a.start_date, start_time: a.start_time, end_date: a.end_date, end_time: a.end_time, price: a.price, location: a.location } },
      };
      yielded++;
      yield ev;
      if (ctx.limit && yielded >= ctx.limit) return;
    }
    if (stale === posts.length) break; // whole page is old news
    if (posts.length < PER_PAGE) break;
  }
}

export const kopavogur: Adapter = {
  name: "menning.kopavogur.is",
  label: "Menning í Kópavogi",
  homepage: "https://menning.kopavogur.is/vidburdir/",
  method: "wp-rest",
  contentPolicy: "full",
  policyReason: "Menningarhús Kópavogsbæjar kynna eigin viðburði.",
  description: "Salurinn, Gerðarsafn, Bókasafn og Náttúrufræðistofa Kópavogs um WordPress REST API með dagsetningum í ACF-reitum.",
  expectedEvents: "100–200 viðburðir framundan",
  fetch: fetchKopavogur,
};
