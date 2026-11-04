import { mapCategories } from "../categories";
import { DAY_MS, decodeEntities, FREE_RE, parsePriceIsk, stripHtml, truncate } from "../text";
import type { IngestEvent, IngestVenue } from "../types";
import type { Adapter, AdapterContext } from "./types";
import { parseIcelandicDateRange } from "./visitakureyri";

/**
 * Norræna húsið (the Nordic House). Its programme page `/dagskra/` lists every upcoming event
 * with day, month, time, hall, categories and price in one request. The WordPress REST API has
 * the posts but no event dates, so it is used once per run only to fetch excerpts and full-size
 * images for the listed slugs. The venue's own site: descriptions and images are kept.
 */

const BASE = "https://nordichouse.is";
const VENUE: IngestVenue = {
  name: "Norræna húsið",
  address: "Sæmundargata 11",
  postalCode: "102",
  city: "Reykjavík",
  lat: 64.13906,
  lng: -21.94737,
  url: BASE,
};

type Post = { slug: string; excerpt?: { rendered: string }; _embedded?: { "wp:featuredmedia"?: { source_url?: string }[] } };

export async function* fetchNordicHouse(ctx: AdapterContext): AsyncGenerator<IngestEvent> {
  const html = await ctx.http.getText(`${BASE}/dagskra/`);
  const items = html.split('<article class="event-list-item').slice(1);
  ctx.log(`${items.length} programme entries`);
  if (items.length === 0) throw new Error("nordichouse.is programme page had no events (markup changed?)");

  const parsed = items.flatMap((a) => {
    const href = /<a href="([^"]+)"/.exec(a)?.[1];
    const day = /<span class="big-number">(\d+)<\/span>/.exec(a)?.[1];
    const month = /<span class="start-month">([^<]+)<\/span>/.exec(a)?.[1]?.replace(".", "");
    if (!href || !day || !month) return [];
    const time = /<span class="time">([^<]*)<\/span>/.exec(a)?.[1]?.trim();
    const title = decodeEntities(stripHtml(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(a)?.[1] ?? "")).trim();
    const terms = [...a.matchAll(/<span class="term-title">([^<]+)<\/span>/g)].map((m) => decodeEntities(m[1]!));
    const hall = stripHtml(/<div class="locations[^"]*">([\s\S]*?)<\/div>/.exec(a)?.[1] ?? "");
    const offer = stripHtml(/<div class="offer">([\s\S]*?)<\/div>/.exec(a)?.[1] ?? "");
    const thumb = /srcset="([^"]+)"/.exec(a)?.[1]?.split(",").map((s) => s.trim().split(" ")[0]!).pop();
    const slug = href.replace(/\/$/, "").split("/").pop()!;
    return [{ href, slug, day: Number(day), month, time, title, terms, hall, offer, thumb }];
  });

  // Excerpts and full-size images for the listed slugs, in one REST call.
  const posts = new Map<string, Post>();
  try {
    const slugs = parsed.map((p) => p.slug).join(",");
    const list = await ctx.http.getJson<Post[]>(`${BASE}/wp-json/wp/v2/event?slug=${encodeURIComponent(slugs)}&per_page=100&_fields=slug,excerpt,_links,_embedded&_embed=wp:featuredmedia`);
    for (const p of list) posts.set(p.slug, p);
  } catch (err) {
    ctx.log(`excerpt lookup failed, continuing without: ${err instanceof Error ? err.message : String(err)}`);
  }

  let yielded = 0;
  for (const p of parsed) {
    const range = parseIcelandicDateRange(`${p.day}. ${p.month}`, ctx.now);
    if (!range) continue;
    const [t1, t2] = (p.time ?? "").split(/\s*[-–]\s*/);
    const at = (t: string | undefined) => {
      const m = /^(\d{1,2}):(\d{2})$/.exec(t ?? "");
      return m ? new Date(range[0].getTime() + Number(m[1]) * 3_600_000 + Number(m[2]) * 60_000) : undefined;
    };
    const startsAt = at(t1) ?? range[0];
    let endsAt = at(t2);
    if (endsAt && endsAt <= startsAt) endsAt = new Date(endsAt.getTime() + DAY_MS);
    if (startsAt.getTime() < ctx.now.getTime() - 6 * 3_600_000) continue;
    const post = posts.get(p.slug);
    const excerpt = post?.excerpt ? stripHtml(post.excerpt.rendered).replace(/\s*\[…\]\s*$/, "…") : undefined;
    const price = parsePriceIsk(p.offer);
    const free = FREE_RE.test(p.offer) || price?.[1] === 0;
    const ev: IngestEvent = {
      source: nordichouse.name,
      externalId: p.slug,
      title: p.title,
      url: p.href,
      description: truncate([p.hall ? `${p.hall}.` : "", excerpt].filter(Boolean).join(" "), 2000),
      imageUrl: post?._embedded?.["wp:featuredmedia"]?.[0]?.source_url ?? p.thumb,
      isFree: free,
      priceMin: free ? 0 : price?.[0],
      priceMax: free ? 0 : price?.[1],
      venue: VENUE,
      categories: mapCategories([...p.terms.filter((t) => t !== "Viðburðir"), p.title]),
      occurrences: [{ startsAt, endsAt, priceMin: free ? 0 : price?.[0], priceMax: free ? 0 : price?.[1] }],
      raw: { slug: p.slug, day: p.day, month: p.month, time: p.time, hall: p.hall, terms: p.terms, offer: p.offer },
    };
    yielded++;
    yield ev;
    if (ctx.limit && yielded >= ctx.limit) return;
  }
}

export const nordichouse: Adapter = {
  name: "nordichouse.is",
  label: "Norræna húsið",
  homepage: `${BASE}/dagskra/`,
  method: "html",
  contentPolicy: "full",
  policyReason: "Staðurinn sjálfur kynnir eigin dagskrá.",
  description: "Dagskrá Norræna hússins: ein síða með öllum viðburðum framundan, auk eins REST-kalls fyrir útdrætti og myndir.",
  expectedEvents: "10–30 viðburðir",
  fetch: fetchNordicHouse,
};
