import { mapCategories } from "../categories";
import { DAY_MS, decodeEntities, expandDaily, parsePriceIsk, stripHtml } from "../text";
import type { IngestEvent, IngestOccurrence } from "../types";
import type { Adapter, AdapterContext } from "./types";
import { parseIcelandicDateRange, parseTimes } from "./visitakureyri";

/**
 * The regional tourism offices (Markaðsstofur landshlutanna) all run the same CMS as
 * visitakureyri.is, with a newer list template: `.event__single` blocks with a date
 * ("7.<br>nóv", "18. sep - 19. des"), a category and a link, but no time or place. Those come
 * from the detail page ("7. nóvember kl. 21:00-00:00", price, location), fetched only for new
 * or changed list entries, at the host's Crawl-delay (5 s). Facts only: these are aggregators.
 */

type Region = { name: string; label: string; base: string; listPath: string; region: string };

type Detail = { date: string; price?: string; location?: string };
type Raw = { list: string; detail?: Detail; town?: string; category?: string };

const MAX_DETAIL_PER_RUN = 25;

function townNames(html: string): Map<string, string> {
  const m = new Map<string, string>();
  for (const o of html.matchAll(/<option value="([a-z0-9-]+)"[^>]*>([^<]+)<\/option>/g)) m.set(o[1]!, decodeEntities(o[2]!.trim()));
  return m;
}

function parseDetail(html: string): Detail | undefined {
  const date = /<div class="entryIntro">\s*<span class="date">([\s\S]*?)<\/span>/.exec(html)?.[1];
  if (!date) return undefined;
  const items = new Map<string, string>();
  for (const it of html.matchAll(/<div class="item ([^"]+)"><h2 class="label">([^<]*)<\/h2>\s*<div class="value">([\s\S]*?)<\/div>/g)) {
    items.set(`${it[1]} ${it[2]}`.toLowerCase(), stripHtml(it[3]!));
  }
  const find = (re: RegExp) => [...items].find(([k]) => re.test(k))?.[1];
  return { date: stripHtml(date).replace(/\s+/g, " "), price: find(/price|verð/), location: find(/location|place|staðsetning|staður|stadur|address|heimilisfang/) };
}

function slots(dateText: string, now: Date): IngestOccurrence[] {
  const [datePart, timePart] = dateText.split(/\s+kl\.?\s+/i);
  const range = parseIcelandicDateRange((datePart ?? "").replace(/\s+/g, " ").trim(), now);
  if (!range) return [];
  const [startTime, endTime] = parseTimes(timePart ?? "");
  const at = (day: Date, time: string | undefined) => {
    const [h, m] = (time ?? "00:00").split(":").map(Number);
    return new Date(day.getTime() + (h ?? 0) * 3_600_000 + (m ?? 0) * 60_000);
  };
  const start = at(range[0], startTime);
  let end: Date | undefined = endTime || range[1] > range[0] ? at(range[1], endTime ?? startTime) : undefined;
  if (end && end <= start) end = endTime ? new Date(end.getTime() + DAY_MS) : undefined;
  return expandDaily(start, end, { from: now, horizonDays: 30 }).map((s) => ({ startsAt: s.startsAt, endsAt: s.endsAt }));
}

function makeAdapter(r: Region): Adapter {
  async function* fetchRegion(ctx: AdapterContext): AsyncGenerator<IngestEvent> {
    const listUrl = `${r.base}${r.listPath}`;
    const html = await ctx.http.getText(listUrl);
    const towns = townNames(html);
    const blocks = html.split('<div class="event__single').slice(1);
    ctx.log(`${blocks.length} list entries`);
    const seen = new Set<string>();
    let details = 0;
    let yielded = 0;
    for (const block of blocks) {
      const link = /<h2 class="entryTitle"><a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(block);
      if (!link) continue;
      const href = decodeEntities(link[1]!);
      const title = decodeEntities(stripHtml(link[2]!)).trim();
      const listDate = stripHtml(/<div class="date">([\s\S]*?)<\/div>/.exec(block)?.[1] ?? "").replace(/\s+/g, " ").trim();
      const internal = href.startsWith("/");
      const externalId = internal ? href.split("/").filter(Boolean).pop()! : `ext-${title}-${listDate}`.toLowerCase().replace(/[^a-z0-9áéíóúýþæðö]+/g, "-");
      if (seen.has(externalId)) continue; // multi-month events are listed once per month
      seen.add(externalId);
      const classes = (/^ ?([^"]*)"/.exec(block)?.[1] ?? "").split(/\s+/);
      const town = [...classes].reverse().map((c) => towns.get(c)).find(Boolean);
      const category = stripHtml(/<div class="category">([\s\S]*?)<\/div>/.exec(block)?.[1] ?? "");

      const prev = ctx.known.get(externalId)?.raw as Raw | undefined;
      let detail: Detail | undefined = prev?.list === listDate ? prev.detail : undefined;
      if (!detail && internal && details < MAX_DETAIL_PER_RUN && Date.now() < ctx.deadline - 10_000) {
        details++;
        try {
          detail = parseDetail(await ctx.http.getText(`${r.base}${href}`));
        } catch (err) {
          ctx.log(`detail failed for ${href}: ${err instanceof Error ? err.message : String(err)}`);
        }
      } else if (!detail && internal && prev?.detail) {
        detail = prev.detail;
      } else if (!detail && internal) {
        ctx.markPartial("detail page budget used up");
      }

      const occurrences = slots(detail?.date ?? listDate, ctx.now);
      if (occurrences.length === 0) continue;
      const price = parsePriceIsk(detail?.price);
      for (const o of occurrences) {
        o.priceMin = price?.[0];
        o.priceMax = price?.[1];
      }
      const venueName = detail?.location?.split("\n")[0]?.trim();
      const ev: IngestEvent = {
        source: r.name,
        externalId,
        title,
        url: internal ? `${r.base}${href}` : href,
        isFree: price?.[1] === 0,
        priceMin: price?.[0],
        priceMax: price?.[1],
        // No place on the page: the town is all we know; the venue classifier turns it into a placeholder.
        venue: venueName ? { name: venueName, city: town } : town ? { name: town, city: town } : undefined,
        categories: mapCategories([category, title]).length ? mapCategories([category, title]) : mapCategories(classes, 1),
        occurrences,
        raw: { list: listDate, detail, town, category } satisfies Raw,
      };
      yielded++;
      yield ev;
      if (ctx.limit && yielded >= ctx.limit) return;
    }
    ctx.log(`${details} detail page(s) fetched`);
  }

  return {
    name: r.name,
    label: r.label,
    homepage: `${r.base}${r.listPath}`,
    method: "html",
    contentPolicy: "facts",
    policyReason: "Markaðsstofa (safnsíða), hvorki skipuleggjandi né staður. Aðeins staðreyndir og tengill.",
    description: `Viðburðadagatal ${r.region}. Listinn og smáatriðasíður lesnar úr HTML, crawl-delay 5 s virt.`,
    expectedEvents: "2–15 viðburðir",
    fetch: fetchRegion,
  };
}

export const visitRegions: Adapter[] = [
  { name: "northiceland.is", label: "Visit North Iceland", base: "https://www.northiceland.is", listPath: "/is/ferdaupplysingar/vidburdir", region: "Norðurlands" },
  { name: "westfjords.is", label: "Visit Westfjords", base: "https://www.westfjords.is", listPath: "/is/upplifun/vidburdir", region: "Vestfjarða" },
  { name: "west.is", label: "Visit West Iceland", base: "https://www.west.is", listPath: "/is/thjonusta/vidburdir", region: "Vesturlands" },
  { name: "south.is", label: "Visit South Iceland", base: "https://www.south.is", listPath: "/is/ferdaupplysingar/vidburdir", region: "Suðurlands" },
  { name: "east.is", label: "Visit Austurland", base: "https://www.east.is", listPath: "/is/upplifun/vidburdir-a-austurlandi", region: "Austurlands" },
  { name: "visitreykjanes.is", label: "Visit Reykjanes", base: "https://www.visitreykjanes.is", listPath: "/is/ferdalagid/vidburdir", region: "Reykjaness" },
].map(makeAdapter);
