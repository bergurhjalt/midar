import { DAY_MS, decodeEntities, isoDate, stripHtml } from "../text";
import type { IngestEvent } from "../types";
import type { Adapter, AdapterContext } from "./types";

/**
 * KSÍ (Knattspyrnusamband Íslands), the football federation. The new www.ksi.is (Astro) renders
 * club fixtures server-side at `/leikir-felaga/felagslid/?category=Fullorðnir&dateFrom=&dateTo=&page=`,
 * 20 matches a page, each card with day and time, pitch, competition, both teams and a match link.
 * The old `www2.ksi.is/vefthjonustur` web service still times out (Nov 2026) and is not used.
 * School tournaments (Grunnskólamót) are listed under adults too and are dropped.
 * Football is out of season November to January, so most runs then yield little or nothing.
 */

const BASE = "https://www.ksi.is";
const HORIZON_DAYS = 30;
const MAX_PAGES = 15;
const SKIP_COMPETITION = /grunnsk[oó]la|skólamót|eldri flokk|old boys/i;

const MONTHS = ["janúar", "febrúar", "mars", "apríl", "maí", "júní", "júlí", "ágúst", "september", "október", "nóvember", "desember"];

type Card = { id: string; when: string; pitch: string; competition: string; home: string; away: string };

function parseCards(html: string): Card[] {
  const out: Card[] = [];
  const parts = html.replace(/<svg[\s\S]*?<\/svg>/g, "").split(/<div class="grid grid-cols-\[70%_auto\]/).slice(1);
  for (const p of parts) {
    const id = /leikur\?id=(\d+)/.exec(p)?.[1];
    const when = /<span class="body-5">([^<]+)<\/span>/.exec(p)?.[1];
    const pitch = /<span class="body-5 overflow-hidden[^"]*">([^<]*)<\/span>/.exec(p)?.[1];
    const competition = /href="\/oll-mot\/mot\?id=\d+"[^>]*>\s*<span[^>]*>([^<]*)<\/span>/.exec(p)?.[1];
    const teams = [...p.matchAll(/<span class="body-4 group-hover:underline[^"]*">([^<]*)<\/span>/g)].map((m) => decodeEntities(m[1]!).trim());
    if (!id || !when || teams.length < 2) continue;
    out.push({
      id,
      when: decodeEntities(when).replace(/\s+/g, " ").trim(),
      pitch: decodeEntities(stripHtml(pitch ?? "")).trim(),
      competition: decodeEntities(competition ?? "").replace(/\s+/g, " ").trim(),
      home: teams[0]!,
      away: teams[1]!,
    });
  }
  return out;
}

/** "Fim 10. september 18:00" → Date (Iceland is UTC), the year that puts it nearest to `now`. */
function parseWhen(s: string, now: Date): Date | undefined {
  const m = /(\d{1,2})\.\s*([a-záéíóúýþæðö]+)\s+(\d{1,2}):(\d{2})/i.exec(s);
  if (!m) return undefined;
  const month = MONTHS.indexOf(m[2]!.toLowerCase());
  if (month < 0) return undefined;
  const candidates = [now.getUTCFullYear() - 1, now.getUTCFullYear(), now.getUTCFullYear() + 1].map((y) =>
    Date.UTC(y, month, Number(m[1]), Number(m[3]), Number(m[4])),
  );
  const best = candidates.reduce((a, b) => (Math.abs(b - now.getTime()) < Math.abs(a - now.getTime()) ? b : a));
  return new Date(best);
}

export async function* fetchKsi(ctx: AdapterContext): AsyncGenerator<IngestEvent> {
  const from = isoDate(ctx.now);
  const to = isoDate(new Date(ctx.now.getTime() + HORIZON_DAYS * DAY_MS));
  const cards = new Map<string, Card>();
  let page = 1;
  for (; page <= MAX_PAGES; page++) {
    if (Date.now() > ctx.deadline - 15_000) {
      ctx.markPartial(`deadline reached at page ${page}`);
      break;
    }
    const url = `${BASE}/leikir-felaga/felagslid/?category=${encodeURIComponent("Fullorðnir")}&dateFrom=${from}&dateTo=${to}${page > 1 ? `&page=${page}` : ""}`;
    const html = await ctx.http.getText(url);
    const list = parseCards(html);
    for (const c of list) cards.set(c.id, c);
    if (list.length === 0 || !html.includes(`page=${page + 1}`)) break;
    if (page === MAX_PAGES) ctx.markPartial(`stopped after ${MAX_PAGES} pages`);
  }
  ctx.log(`${cards.size} matches between ${from} and ${to} (${page} page(s))`);

  let yielded = 0;
  let skipped = 0;
  for (const c of cards.values()) {
    if (SKIP_COMPETITION.test(c.competition)) {
      skipped++;
      continue;
    }
    const startsAt = parseWhen(c.when, ctx.now);
    if (!startsAt || startsAt.getTime() < ctx.now.getTime() - 3 * 3_600_000) continue;
    const ev: IngestEvent = {
      source: ksi.name,
      externalId: c.id,
      title: `${c.home} – ${c.away}${c.competition ? ` (${c.competition})` : ""}`,
      url: `${BASE}/leikir-og-urslit/felagslid/leikur?id=${c.id}`,
      description: `Fótbolti${c.competition ? `, ${c.competition}` : ""}: ${c.home} tekur á móti ${c.away}${c.pitch ? ` á ${c.pitch}` : ""}.`,
      venue: c.pitch ? { name: c.pitch } : undefined,
      organizer: { name: c.home },
      categories: [{ slug: "ithrottir", name: "Íþróttir" }],
      occurrences: [{ startsAt, endsAt: new Date(startsAt.getTime() + 110 * 60_000) }],
      raw: c,
    };
    yielded++;
    yield ev;
    if (ctx.limit && yielded >= ctx.limit) return;
  }
  if (skipped) ctx.log(`${skipped} school-tournament matches skipped`);
}

export const ksi: Adapter = {
  name: "ksi.is",
  label: "KSÍ (fótbolti)",
  homepage: `${BASE}/leikir-felaga/felagslid/`,
  method: "html",
  contentPolicy: "full",
  policyReason: "Leikjadagskrá sambandsins sjálfs; staðreyndir um leiki.",
  description: "Leikir meistaraflokka í fótbolta næstu 30 daga af leikjasíðu ksi.is (Besta deild, neðri deildir, bikar, vetrarmót). Lítið sem ekkert yfir veturinn.",
  expectedEvents: "0–20 utan tímabils, 100–300 á sumrin",
  fetch: fetchKsi,
};
