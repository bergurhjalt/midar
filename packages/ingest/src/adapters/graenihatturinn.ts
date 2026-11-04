import { mapCategories } from "../categories";
import { decodeEntities, parsePriceIsk, stripHtml, truncate } from "../text";
import type { IngestEvent, IngestVenue } from "../types";
import type { Adapter, AdapterContext } from "./types";

/**
 * Græni hatturinn, the concert bar on Hafnarstræti in Akureyri. It sells its own tickets (not on
 * tix.is). The front page lists every upcoming show (`a.events--item`: id, date, title, price,
 * poster); the start time and the text are only on the event page (og:title "DIMMA - 07.11.2026
 * 21:00", `.page-builder__description`), which is fetched once per event and then reused from the
 * previous run unless the list entry changed. The venue's own site.
 */

const BASE = "https://www.graenihatturinn.is";
const MAX_DETAIL = 30;
const VENUE: IngestVenue = {
  name: "Græni hatturinn",
  address: "Hafnarstræti 96",
  postalCode: "600",
  city: "Akureyri",
  lat: 65.68225,
  lng: -18.09021,
  url: BASE,
};

type Entry = { id: string; href: string; date: string; title: string; price: string; poster?: string };
type Detail = { time?: string; description?: string };
type Raw = Entry & { detail?: Detail };

function parseList(html: string): Entry[] {
  const out: Entry[] = [];
  for (const m of html.matchAll(/<a href="(https:\/\/www\.graenihatturinn\.is\/is\/[^"]+\/eid\/(\d+))"[^>]*data-date="(\d{2}-\d{2}-\d{4})"[^>]*class="events--item"\s*>([\s\S]*?)<\/a>/g)) {
    const body = m[4]!;
    const title = decodeEntities(stripHtml(/info--title name">([\s\S]*?)<\/div>/.exec(body)?.[1] ?? "")).trim();
    const price = decodeEntities(stripHtml(/event--price">([\s\S]*?)<\/div>/.exec(body)?.[1] ?? "")).trim();
    const srcset = [...body.matchAll(/srcset="([^"]+)"/g)].map((s) => s[1]!.split(",")[0]!.trim().split(" ")[0]!).pop();
    if (title) out.push({ id: m[2]!, href: m[1]!, date: m[3]!, title, price, poster: srcset });
  }
  return out;
}

function parseDetail(html: string): Detail {
  const og = decodeEntities(/<meta property="og:title" content="([^"]*)"/.exec(html)?.[1] ?? "");
  const time = /\d{2}\.\d{2}\.\d{4}\s+(\d{1,2}:\d{2})\s*$/.exec(og)?.[1];
  const blocks = [...html.matchAll(/<div class="page-builder__description">([\s\S]*?)<\/div>/g)].map((b) => decodeEntities(stripHtml(b[1]!)).trim());
  const description = blocks.filter(Boolean).join("\n\n");
  return { time, description: description || undefined };
}

export async function* fetchGraeniHatturinn(ctx: AdapterContext): AsyncGenerator<IngestEvent> {
  const entries = parseList(await ctx.http.getText(`${BASE}/is`));
  ctx.log(`${entries.length} shows listed`);
  if (entries.length === 0) throw new Error("graenihatturinn.is listed no shows (markup changed?)");

  let fetched = 0;
  let yielded = 0;
  for (const e of entries) {
    const known = ctx.known.get(e.id)?.raw as Partial<Raw> | null | undefined;
    let detail = known?.detail && known.date === e.date && known.title === e.title ? known.detail : undefined;
    if (!detail) {
      if (fetched < MAX_DETAIL && Date.now() < ctx.deadline - 10_000) {
        fetched++;
        try {
          detail = parseDetail(await ctx.http.getText(e.href));
        } catch (err) {
          ctx.log(`detail fetch failed for ${e.href}: ${err instanceof Error ? err.message : String(err)}`);
        }
      } else {
        ctx.markPartial("detail budget used up");
      }
      detail ??= known?.detail;
    }
    const [dd, mm, yyyy] = e.date.split("-");
    const time = detail?.time ?? "21:00";
    const startsAt = new Date(`${yyyy}-${mm}-${dd}T${time.padStart(5, "0")}:00Z`);
    if (Number.isNaN(startsAt.getTime()) || startsAt.getTime() < ctx.now.getTime() - 6 * 3_600_000) continue;
    const price = parsePriceIsk(e.price);
    const raw: Raw = { ...e, detail };
    const ev: IngestEvent = {
      source: graenihatturinn.name,
      externalId: e.id,
      title: e.title,
      url: e.href,
      description: truncate(detail?.description, 4000),
      imageUrl: e.poster,
      priceMin: price?.[0],
      priceMax: price?.[1],
      isFree: price?.[1] === 0,
      venue: VENUE,
      categories: mapCategories([e.title, "tónleikar"], 2),
      occurrences: [{ startsAt, priceMin: price?.[0], priceMax: price?.[1], ticketUrl: e.href }],
      raw: { ...raw, detail: detail ? { time: detail.time, description: truncate(detail.description, 4000) } : undefined },
    };
    yielded++;
    yield ev;
    if (ctx.limit && yielded >= ctx.limit) return;
  }
}

export const graenihatturinn: Adapter = {
  name: "graenihatturinn.is",
  label: "Græni hatturinn",
  homepage: `${BASE}/is`,
  method: "html",
  contentPolicy: "full",
  policyReason: "Staðurinn sjálfur kynnir eigin tónleika og selur miða sjálfur.",
  description: "Tónleikar á Græna hattinum á Akureyri: listinn á forsíðunni og hver viðburðarsíða einu sinni fyrir tíma og texta.",
  expectedEvents: "15–30 tónleikar",
  fetch: fetchGraeniHatturinn,
};
