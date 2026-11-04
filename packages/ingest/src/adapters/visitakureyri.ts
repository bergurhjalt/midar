import { mapCategories } from "../categories";
import { DAY_MS, decodeEntities, expandDaily, normalize, stripHtml, truncate } from "../text";
import type { IngestEvent, IngestOccurrence } from "../types";
import type { Adapter, AdapterContext } from "./types";

/**
 * visitakureyri.is (Markaðsstofa Norðurlands): the event calendar for Akureyri and the north.
 * Plain HTML list, no feed or structured data; the list page has everything we need (dates,
 * times, place, categories, image) so one request per run. robots.txt asks for Crawl-delay 5,
 * which the HTTP client honours.
 */

const BASE = "https://www.visitakureyri.is";
const LIST = `${BASE}/is/vidburdadagatal`;

const MONTHS = ["januar", "februar", "mars", "april", "mai", "juni", "juli", "agust", "september", "oktober", "november", "desember"];

function monthIndex(name: string | undefined): number | undefined {
  if (!name) return undefined;
  const n = normalize(name).replace(/\s/g, "");
  const i = MONTHS.findIndex((m) => n.startsWith(m.slice(0, 3)));
  return i >= 0 ? i : undefined;
}

/** Picks the year that puts `day.month` nearest to now, leaning to the past for the start of an ongoing range. */
function withYear(day: number, month: number, now: Date, notBefore?: Date): Date {
  const y = now.getUTCFullYear();
  const candidates = [y - 1, y, y + 1].map((yy) => new Date(Date.UTC(yy, month, day)));
  const ok = candidates.filter((d) => (notBefore ? d.getTime() >= notBefore.getTime() - DAY_MS : true));
  const pool = ok.length ? ok : candidates;
  return pool.reduce((best, d) => (Math.abs(d.getTime() - now.getTime()) < Math.abs(best.getTime() - now.getTime()) ? d : best));
}

/** "6. júní - 31. desember" | "3. - 7. nóvember" | "5. nóvember" → [start, end] days (UTC midnight). */
export function parseIcelandicDateRange(text: string, now: Date): [Date, Date] | undefined {
  const t = text.replace(/\s+/g, " ").trim();
  const range = /^(\d{1,2})\.\s*([a-záéíóúýþæðö]+)?\s*[-–—]\s*(\d{1,2})\.\s*([a-záéíóúýþæðö]+)$/i.exec(t);
  if (range) {
    const endMonth = monthIndex(range[4]);
    const startMonth = range[2] ? monthIndex(range[2]) : endMonth;
    if (startMonth === undefined || endMonth === undefined) return undefined;
    const start = withYear(Number(range[1]), startMonth, now);
    let end = new Date(Date.UTC(start.getUTCFullYear(), endMonth, Number(range[3])));
    if (end < start) end = new Date(Date.UTC(start.getUTCFullYear() + 1, endMonth, Number(range[3])));
    return [start, end];
  }
  const single = /^(\d{1,2})\.\s*([a-záéíóúýþæðö]+)$/i.exec(t);
  if (single) {
    const m = monthIndex(single[2]);
    if (m === undefined) return undefined;
    const d = withYear(Number(single[1]), m, now, new Date(now.getTime() - 2 * DAY_MS));
    return [d, d];
  }
  return undefined;
}

export function parseTimes(text: string): [string | undefined, string | undefined] {
  const m = /(\d{1,2}:\d{2})(?:\s*[-–—]\s*(\d{1,2}:\d{2}))?/.exec(text);
  return m ? [m[1], m[2]] : [undefined, undefined];
}

const field = (block: string, cls: string) => {
  const m = new RegExp(`class="${cls}"[^>]*>([\\s\\S]*?)</div>`).exec(block);
  return m ? stripHtml(m[1]!) : "";
};

export async function* fetchVisitAkureyri(ctx: AdapterContext): AsyncGenerator<IngestEvent> {
  const html = await ctx.http.getText(LIST);
  const blocks = html.split(/<div class="event (?=[^"]*hasImage|[^"]*app)/).slice(1);
  ctx.log(`${blocks.length} list entries`);
  if (blocks.length === 0) throw new Error("visitakureyri.is list page had no events (markup changed?)");

  let yielded = 0;
  let unparsed = 0;
  for (const block of blocks) {
    const link = /<h2 class="entryTitle"><a href="([^"]+)">([\s\S]*?)<\/a>/.exec(block);
    if (!link) continue;
    const href = link[1]!;
    const title = decodeEntities(stripHtml(link[2]!)).trim();
    const dateText = field(block, "date");
    const range = parseIcelandicDateRange(dateText, ctx.now);
    if (!range) {
      unparsed++;
      ctx.log(`could not parse date "${dateText}" for "${title}"`);
      continue;
    }
    const [startTime, endTime] = parseTimes(field(block, "time"));
    const [startDay, endDay] = range;
    const at = (day: Date, time: string | undefined) => {
      const [h, m] = (time ?? "00:00").split(":").map(Number);
      return new Date(day.getTime() + (h ?? 0) * 3_600_000 + (m ?? 0) * 60_000);
    };
    const start = at(startDay, startTime);
    let end: Date | undefined = endTime || endDay > startDay ? at(endDay, endTime ?? startTime) : undefined;
    if (end && end <= start) end = endTime ? new Date(end.getTime() + DAY_MS) : undefined;
    const slots = expandDaily(start, end, { from: ctx.now, horizonDays: 30 });
    if (slots.length === 0) continue;

    const location = field(block, "location");
    const description = field(block, "description");
    const categories = [...block.matchAll(/class="event__category">\s*([\s\S]*?)\s*<\/span>/g)].map((m) => decodeEntities(m[1]!.trim()));
    const image = /background-image:url\('([^']+)'\)/.exec(block)?.[1];
    const free = /no-charge/.test(block.slice(0, 400)) || categories.some((c) => /ókeypis/i.test(c));
    const occurrences: IngestOccurrence[] = slots.map((s) => ({ startsAt: s.startsAt, endsAt: s.endsAt, priceMin: free ? 0 : undefined, priceMax: free ? 0 : undefined }));
    const ev: IngestEvent = {
      source: visitakureyri.name,
      externalId: href.replace(/^\/is\/vidburdadagatal\//, "").replace(/\/$/, ""),
      title,
      url: `${BASE}${href}`,
      description: truncate(description, 2000) || undefined,
      imageUrl: image ? `${BASE}${image.replace("/images/xs/", "/images/lg/")}` : undefined,
      isFree: free,
      venue: location ? { name: location, city: "Akureyri" } : undefined,
      categories: mapCategories([...categories.filter((c) => !/ókeypis|listasumar/i.test(c)), title]),
      occurrences,
      raw: { date: dateText, time: field(block, "time"), location, categories },
    };
    yielded++;
    yield ev;
    if (ctx.limit && yielded >= ctx.limit) return;
  }
  if (unparsed) ctx.log(`${unparsed} entr(ies) skipped: unparseable date`);
}

export const visitakureyri: Adapter = {
  name: "visitakureyri.is",
  label: "Visit Akureyri",
  homepage: LIST,
  method: "html",
  contentPolicy: "facts",
  policyReason: "Markaðsstofa (safnsíða), hvorki skipuleggjandi né staður. Aðeins staðreyndir og tengill.",
  description: "Viðburðadagatal Norðurlands (Markaðsstofa Norðurlands). Listinn er lesinn úr HTML, eitt kall á keyrslu, crawl-delay 5 s virt.",
  expectedEvents: "60–100 viðburðir",
  fetch: fetchVisitAkureyri,
};
