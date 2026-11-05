import { DAY_MS, decodeEntities, isoDate, stripHtml } from "../text";
import type { IngestEvent, IngestTeam } from "../types";
import type { Adapter, AdapterContext } from "./types";

/**
 * KSÍ (Knattspyrnusamband Íslands), the football federation. The new www.ksi.is (Astro) renders
 * fixtures and results server-side, 20 cards a page, each card with day and time, pitch,
 * competition, both teams with their crests (comet.ksi.is) and a match link:
 *   /leikir-felaga/felagslid/?category=Fullorðnir&dateFrom=&dateTo=&page=   club fixtures (senior)
 *   /leikir-felaga/felagslid/?category=Yngri flokkar&...                      youth club fixtures
 *   /leikir-felaga/landslid/                                                  national team fixtures
 *   /leikir-og-urslit/felagslid/?category=Fullorðnir&month=M&year=Y&toggle=results   results (score between the teams; month is 0-based, date params are ignored)
 * Every KSÍ competition appears in these lists (Besta deild karla og kvenna, Lengjudeild, 2.–4. deild,
 * Mjólkurbikar, Fótbolti.net bikar, Lengjubikar, youth leagues, national teams). School tournaments
 * (Grunnskólamót) and old-boys games are listed under adults too and are dropped.
 * The old `www2.ksi.is/vefthjonustur` web service still times out (Nov 2026) and is not used.
 * Football is out of season November to January, so most runs then yield little.
 */

const BASE = "https://www.ksi.is";
const HORIZON_DAYS = 30;
const RESULTS_DAYS = 10;
const MAX_PAGES = 15;
const SKIP_COMPETITION = /grunnsk[oó]la|skólamót|eldri flokk|old boys|öldunga/i;
const NO_CREST = /noImageAvailable/i;

const MONTHS = ["janúar", "febrúar", "mars", "apríl", "maí", "júní", "júlí", "ágúst", "september", "október", "nóvember", "desember"];

type Side = { name: string; id?: string; crest?: string };
type Card = { id: string; when: string; pitch: string; competition: string; competitionId?: string; home: Side; away: Side; homeScore?: number; awayScore?: number };

function parseSide(a: string): Side | undefined {
  const name = decodeEntities(/<span class="body-4[^"]*">([^<]*)<\/span>/.exec(a)?.[1] ?? "").trim();
  if (!name) return undefined;
  const id = /lid\?id=(\d+)/.exec(a)?.[1];
  const img = /<img src="([^"]+)"/.exec(a)?.[1];
  const crest = img && !NO_CREST.test(img) ? decodeEntities(img) : undefined;
  return { name, id, crest };
}

export function parseCards(html: string): Card[] {
  const out: Card[] = [];
  const parts = html.replace(/<svg[\s\S]*?<\/svg>/g, "").split(/<div class="grid grid-cols-\[70%_auto\]/).slice(1);
  for (const p of parts) {
    const id = /leikur\?id=(\d+)/.exec(p)?.[1];
    const when = /<span class="body-5">([^<]+)<\/span>/.exec(p)?.[1];
    const pitch = /<span class="body-5 overflow-hidden[^"]*">([^<]*)<\/span>/.exec(p)?.[1];
    const comp = /href="\/oll-mot\/mot\?id=(\d+)"[^>]*>\s*<span[^>]*>([^<]*)<\/span>/.exec(p);
    // The two team links inside the centre grid; the score (or "-") sits between them.
    const centre = /grid-cols-\[1fr_auto_1fr\][\s\S]*?<\/a>\s*<span class="body-4 whitespace-nowrap">([^<]*)<\/span>\s*<a[\s\S]*?<\/a>/.exec(p);
    const links = [...(centre?.[0] ?? "").matchAll(/<a href="\/oll-mot\/mot\/lid[^"]*"[\s\S]*?<\/a>/g)].map((m) => m[0]);
    const home = links[0] ? parseSide(links[0]) : undefined;
    const away = links[1] ? parseSide(links[1]) : undefined;
    if (!when || !home || !away) continue;
    const score = /^\s*(\d+)\s*-\s*(\d+)\s*$/.exec(centre?.[1] ?? "");
    out.push({
      id: id ?? `${home.id ?? home.name}-${away.id ?? away.name}-${when}`.replace(/\s+/g, "_"),
      when: decodeEntities(when).replace(/\s+/g, " ").trim(),
      pitch: decodeEntities(stripHtml(pitch ?? "")).trim(),
      competition: decodeEntities(comp?.[2] ?? "").replace(/\s+/g, " ").trim(),
      competitionId: comp?.[1],
      home,
      away,
      homeScore: score ? Number(score[1]) : undefined,
      awayScore: score ? Number(score[2]) : undefined,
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

type Listing = { path: string; category?: string; national: boolean; results: boolean };

const LISTINGS: Listing[] = [
  { path: "/leikir-felaga/felagslid/", category: "Fullorðnir", national: false, results: false },
  { path: "/leikir-og-urslit/felagslid/", category: "Fullorðnir", national: false, results: true },
  { path: "/leikir-felaga/landslid/", national: true, results: false },
  { path: "/leikir-og-urslit/landslid/", national: true, results: true },
  { path: "/leikir-felaga/felagslid/", category: "Yngri flokkar", national: false, results: false },
];

async function crawl(ctx: AdapterContext, l: Listing, from: string, to: string): Promise<Card[]> {
  const cards = new Map<string, Card>();
  for (let page = 1; page <= MAX_PAGES; page++) {
    if (Date.now() > ctx.deadline - 15_000) {
      ctx.markPartial(`deadline reached at ${l.path} page ${page}`);
      break;
    }
    const q = new URLSearchParams();
    if (l.category) q.set("category", l.category);
    if (l.results) {
      // The results list ignores date parameters; it takes a month (0-based) and a year.
      q.set("month", String(ctx.now.getUTCMonth()));
      q.set("year", String(ctx.now.getUTCFullYear()));
      q.set("toggle", "results");
    } else {
      q.set("dateFrom", from);
      q.set("dateTo", to);
    }
    if (page > 1) q.set("page", String(page));
    let html: string;
    try {
      html = await ctx.http.getText(`${BASE}${l.path}?${q}`);
    } catch (err) {
      ctx.log(`${l.path} (${l.category ?? "landslið"}): ${err instanceof Error ? err.message : String(err)}`);
      if (page === 1 && !l.results && !l.national && l.category === "Fullorðnir") throw err;
      ctx.markPartial(`${l.path} failed`);
      break;
    }
    const list = parseCards(html);
    const before = cards.size;
    for (const c of list) cards.set(c.id, c);
    // The results list repeats its first page for unknown page numbers; stop when nothing new arrived.
    if (list.length === 0 || cards.size === before || !html.includes(`page=${page + 1}`)) break;
    if (page === MAX_PAGES) ctx.markPartial(`stopped after ${MAX_PAGES} pages of ${l.path}`);
  }
  return [...cards.values()];
}

const side = (s: Side): IngestTeam => ({ name: s.name, externalId: s.id, crestUrl: s.crest });

export async function* fetchKsi(ctx: AdapterContext): AsyncGenerator<IngestEvent> {
  const from = isoDate(ctx.now);
  const to = isoDate(new Date(ctx.now.getTime() + HORIZON_DAYS * DAY_MS));
  const pastFrom = isoDate(new Date(ctx.now.getTime() - RESULTS_DAYS * DAY_MS));
  const seen = new Set<string>();
  let yielded = 0;
  let skipped = 0;
  for (const l of LISTINGS) {
    const cards = await crawl(ctx, l, l.results ? pastFrom : from, l.results ? isoDate(ctx.now) : to);
    ctx.log(`${cards.length} ${l.results ? "results" : "fixtures"} from ${l.path}${l.category ? ` (${l.category})` : ""}`);
    for (const c of cards) {
      if (seen.has(c.id)) continue;
      if (SKIP_COMPETITION.test(c.competition)) {
        skipped++;
        continue;
      }
      const startsAt = parseWhen(c.when, ctx.now);
      if (!startsAt) continue;
      if (!l.results && startsAt.getTime() < ctx.now.getTime() - 3 * 3_600_000) continue;
      if (l.results && (startsAt.getTime() < ctx.now.getTime() - RESULTS_DAYS * DAY_MS || (c.homeScore == null && startsAt.getTime() > ctx.now.getTime()))) continue;
      seen.add(c.id);
      const youth = l.category === "Yngri flokkar";
      const played = c.homeScore != null && c.awayScore != null;
      const ev: IngestEvent = {
        source: ksi.name,
        externalId: c.id,
        title: `${c.home.name} – ${c.away.name}${c.competition ? ` (${c.competition})` : ""}`,
        url: /^\d+$/.test(c.id) ? `${BASE}/leikir-og-urslit/${l.national ? "landslid" : "felagslid"}/leikur?id=${c.id}` : `${BASE}${l.path}`,
        description: `Fótbolti${c.competition ? `, ${c.competition}` : ""}: ${c.home.name} ${played ? "mætti" : "tekur á móti"} ${c.away.name}${c.pitch ? ` á ${c.pitch}` : ""}.${played ? ` Úrslit ${c.homeScore}–${c.awayScore}.` : ""}`,
        venue: c.pitch ? { name: c.pitch } : undefined,
        organizer: l.national ? { name: "KSÍ", url: BASE } : { name: c.home.name },
        categories: youth ? [{ slug: "ithrottir", name: "Íþróttir" }, { slug: "fjolskyldan", name: "Fyrir börn" }] : [{ slug: "ithrottir", name: "Íþróttir" }],
        kind: "match",
        match: {
          sport: "football",
          competition: c.competition || undefined,
          home: side(c.home),
          away: side(c.away),
          homeScore: c.homeScore,
          awayScore: c.awayScore,
          result: played ? "finished" : "scheduled",
          national: l.national,
        },
        occurrences: [{ startsAt, endsAt: new Date(startsAt.getTime() + 110 * 60_000) }],
        raw: { id: c.id, when: c.when, pitch: c.pitch, competition: c.competition, home: c.home, away: c.away, score: played ? [c.homeScore, c.awayScore] : null, youth, national: l.national },
      };
      yielded++;
      yield ev;
      if (ctx.limit && yielded >= ctx.limit) return;
    }
  }
  if (skipped) ctx.log(`${skipped} school or old-boys matches skipped`);
}

export const ksi: Adapter = {
  name: "ksi.is",
  label: "KSÍ (fótbolti)",
  homepage: `${BASE}/leikir-felaga/felagslid/`,
  method: "html",
  contentPolicy: "full",
  policyReason: "Leikjadagskrá sambandsins sjálfs; staðreyndir um leiki og merki félaganna.",
  description: "Leikir og úrslit í fótbolta af ksi.is: meistaraflokkar félaga (allar deildir og bikarar), yngri flokkar og landslið, næstu 30 daga og úrslit síðustu 10 daga, með merkjum félaganna.",
  expectedEvents: "0–30 utan tímabils, 200–600 á sumrin",
  fetch: fetchKsi,
};
