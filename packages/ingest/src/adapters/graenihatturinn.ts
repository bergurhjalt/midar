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
const RETRY_MS = 15_000;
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

const MONTHS = ["janúar", "febrúar", "mars", "apríl", "maí", "júní", "júlí", "ágúst", "september", "október", "nóvember", "desember"];

/** The value of one attribute in an opening tag, whatever the attribute order or line breaks. */
function attr(tag: string, name: string): string | undefined {
  const v = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(tag);
  return v ? decodeEntities(v[1] ?? v[2] ?? "") : undefined;
}

/** Text of the first element whose class list holds `cls`, inside one list item. */
function textOfClass(body: string, cls: string): string {
  const m = new RegExp(`<(div|p|span)\\b[^>]*class\\s*=\\s*"[^"]*\\b${cls}\\b[^"]*"[^>]*>([\\s\\S]*?)</\\1>`).exec(body);
  return m ? decodeEntities(stripHtml(m[2]!)).replace(/\s+/g, " ").trim() : "";
}

/** "26. desember 2026" (the visible date) as "26-12-2026", for an item without `data-date`. */
function visibleDate(text: string): string | undefined {
  const m = /(\d{1,2})\.\s*([a-záéíóúýþæö]+)\s+(\d{4})/i.exec(text);
  const month = m ? MONTHS.indexOf(m[2]!.toLowerCase()) + 1 : 0;
  return m && month ? `${m[1]!.padStart(2, "0")}-${String(month).padStart(2, "0")}-${m[3]}` : undefined;
}

/**
 * One entry per `<a class="events--item">` on the list page. Reads the opening tag's attributes
 * by name (order, quoting and line breaks vary between site builds), takes a relative or absolute
 * link with `/eid/<id>`, and falls back to the visible date when `data-date` is missing.
 */
export function parseList(html: string): Entry[] {
  const out: Entry[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)) {
    const tag = m[1]!;
    if (!/(^|\s)events--item(\s|$)/.test(attr(tag, "class") ?? "")) continue;
    const rawHref = attr(tag, "href");
    if (!rawHref) continue;
    let href: string;
    try {
      href = new URL(rawHref, `${BASE}/is/`).toString();
    } catch {
      continue;
    }
    const id = /\/eid\/(\d+)/.exec(href)?.[1] ?? /^event_(\d+)$/.exec(attr(tag, "id") ?? "")?.[1];
    const body = m[2]!;
    const date = /^\d{2}-\d{2}-\d{4}$/.test(attr(tag, "data-date") ?? "") ? attr(tag, "data-date")! : visibleDate(textOfClass(body, "event--date"));
    const title = textOfClass(body, "info--title");
    if (!id || !date || !title || seen.has(id)) continue;
    seen.add(id);
    const price = textOfClass(body, "event--price");
    // The largest poster: the <img> fallback (its srcset, else its src), else the last <source>.
    const img = /<img\b[^>]*\bsrc\s*=\s*"[^"]*\/poster\/[^"]*"[^>]*>/.exec(body)?.[0];
    const poster = (img ? (attr(img, "srcset") ?? attr(img, "src")) : [...body.matchAll(/srcset="([^"]+)"/g)].pop()?.[1])?.split(",")[0]!.trim().split(/\s+/)[0];
    out.push({ id, href, date, title, price, poster: poster || undefined });
  }
  return out;
}

/** A short description of a page that listed nothing, for the run log. */
function pageSummary(html: string): string {
  const title = decodeEntities(/<title>([^<]*)/i.exec(html)?.[1] ?? "").replace(/\s+/g, " ").trim();
  return `${html.length} bytes, title "${title.slice(0, 80)}", ${(html.match(/events--item/g) ?? []).length} "events--item" marker(s)`;
}

export function parseDetail(html: string): Detail {
  const og = decodeEntities(/<meta property="og:title" content="([^"]*)"/.exec(html)?.[1] ?? "");
  const time = /\d{2}\.\d{2}\.\d{4}\s+(\d{1,2}:\d{2})\s*$/.exec(og)?.[1];
  const blocks = [...html.matchAll(/<div class="page-builder__description">([\s\S]*?)<\/div>/g)].map((b) => decodeEntities(stripHtml(b[1]!)).trim());
  const description = blocks.filter(Boolean).join("\n\n");
  return { time, description: description || undefined };
}

export async function* fetchGraeniHatturinn(ctx: AdapterContext, retryMs = RETRY_MS): AsyncGenerator<IngestEvent> {
  let html = await ctx.http.getText(`${BASE}/is`);
  let entries = parseList(html);
  if (entries.length === 0) {
    // The list is a static page the site rewrites up to every minute; a read mid-rewrite can list
    // nothing. One more try after a pause before calling it a markup change.
    ctx.log(`no shows on the first read (${pageSummary(html)}); retrying once`);
    await new Promise((r) => setTimeout(r, retryMs));
    html = await ctx.http.getText(`${BASE}/is`);
    entries = parseList(html);
  }
  ctx.log(`${entries.length} shows listed`);
  if (entries.length === 0) throw new Error(`graenihatturinn.is listed no shows (markup changed?): ${pageSummary(html)}`);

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
  fetch: (ctx) => fetchGraeniHatturinn(ctx),
};
