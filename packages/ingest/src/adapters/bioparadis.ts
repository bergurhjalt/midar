import { decodeEntities, stripHtml, truncate } from "../text";
import type { IngestEvent, IngestOccurrence, IngestVenue } from "../types";
import { cinemaCategories, detailCache, inCinemaHorizon } from "./cinema";
import type { Adapter, AdapterContext } from "./types";

/**
 * Bíó Paradís, the art-house cinema on Hverfisgata. The front page carries the whole programme
 * in its "DAGSKRÁ" tab (`#shows_ALLT`): per film the poster, title, series label and every
 * showtime with its date, subtitle language and booking link. One request per run, plus the
 * film page (og:description) once for each film not seen before. The cinema's own site.
 */

const BASE = "https://bioparadis.is";
const VENUE: IngestVenue = {
  name: "Bíó Paradís",
  address: "Hverfisgata 54",
  postalCode: "101",
  city: "Reykjavík",
  lat: 64.14555,
  lng: -21.92737,
  url: BASE,
};

const MONTHS = ["janúar", "febrúar", "mars", "apríl", "maí", "júní", "júlí", "ágúst", "september", "október", "nóvember", "desember"];

type Film = { id: string; href: string; title: string; poster?: string; series?: string; shows: { startsAt: Date; sub?: string; ticketUrl?: string }[] };

function parseProgramme(html: string): Film[] {
  const start = html.indexOf('id="shows_ALLT"');
  if (start < 0) return [];
  const block = html.slice(start);
  const films: Film[] = [];
  for (const li of block.split("<li><div class='poster'>").slice(1)) {
    const href = /<h4><a href='([^']+)'>/.exec(li)?.[1];
    const id = href ? /\/mynd\/(\d+)_/.exec(href)?.[1] : undefined;
    if (!href || !id) continue;
    const title = decodeEntities(stripHtml(/<h4><a [^>]*>([\s\S]*?)<\/a><\/h4>/.exec(li)?.[1] ?? "")).trim();
    const poster = /<img src='([^']+)'/.exec(li)?.[1];
    const series = /<span class='event'>([^<]+)<\/span>/.exec(li)?.[1];
    const shows: Film["shows"] = [];
    for (const s of li.matchAll(/<li class='showtime-hover-buy'>([\s\S]*?)<\/li>/g)) {
      const body = s[1]!;
      const date = /showtime-date-header'>[^\d]*(\d{1,2})\.\s*([^\s<]+)\s+(\d{4})/.exec(body);
      const time = /top-showtime'>(\d{1,2}):(\d{2})/.exec(body);
      if (!date || !time) continue;
      const month = MONTHS.indexOf(date[2]!.toLowerCase());
      if (month < 0) continue;
      const startsAt = new Date(Date.UTC(Number(date[3]), month, Number(date[1]), Number(time[1]), Number(time[2])));
      const sub = /<span class='sub'>\s*([^<]+)<\/span>/.exec(body)?.[1]?.trim();
      const ticketUrl = /href='(https:\/\/tickets\.bioparadis\.is[^']+)'/.exec(body)?.[1];
      shows.push({ startsAt, sub, ticketUrl });
    }
    films.push({ id, href: new URL(href, BASE).toString(), title, poster, series: series ? decodeEntities(series) : undefined, shows });
  }
  return films;
}

/** og:description is entity-encoded twice; Icelandic text first, then "English …". */
function filmDescription(html: string): string {
  const og = /<meta property="og:description" content="([^"]*)"/.exec(html)?.[1] ?? "";
  const text = decodeEntities(decodeEntities(og)).replace(/\s+/g, " ").trim();
  return text;
}

export async function* fetchBioParadis(ctx: AdapterContext): AsyncGenerator<IngestEvent> {
  const films = parseProgramme(await ctx.http.getText(`${BASE}/`));
  ctx.log(`${films.length} films in the programme`);
  if (films.length === 0) throw new Error("bioparadis.is programme tab not found (markup changed?)");

  const detail = detailCache<string>(ctx, "description");
  let yielded = 0;
  for (const f of films) {
    const occurrences: IngestOccurrence[] = f.shows
      .filter((s) => inCinemaHorizon(s.startsAt, ctx.now))
      .map((s) => ({ startsAt: s.startsAt, ticketUrl: s.ticketUrl }));
    if (occurrences.length === 0 || !f.title) continue;
    const description = await detail(f.id, async () => filmDescription(await ctx.http.getText(f.href)));
    const subs = [...new Set(f.shows.map((s) => s.sub).filter(Boolean))];
    const ev: IngestEvent = {
      source: bioparadis.name,
      externalId: f.id,
      title: f.title,
      url: f.href,
      description: truncate([description, subs.length ? `Texti: ${subs.join(", ")}.` : ""].filter(Boolean).join("\n\n"), 2000),
      imageUrl: f.poster,
      venue: VENUE,
      categories: cinemaCategories([f.title, f.series]),
      kind: "film",
      film: { subtitles: subs.length ? subs.join(", ") : undefined, dubbed: /ísl\.?\s*tal|íslenskt tal/i.test(f.title) },
      occurrences,
      raw: { id: f.id, title: f.title, series: f.series, description: description ?? null },
    };
    yielded++;
    yield ev;
    if (ctx.limit && yielded >= ctx.limit) return;
  }
}

export const bioparadis: Adapter = {
  name: "bioparadis.is",
  label: "Bíó Paradís",
  homepage: BASE,
  method: "html",
  contentPolicy: "full",
  policyReason: "Bíóið sjálft kynnir eigin dagskrá.",
  description: "Öll dagskrá Bíó Paradísar af forsíðunni (DAGSKRÁ-flipinn), ein mynd = einn viðburður með öllum sýningum næstu 14 daga.",
  expectedEvents: "20–40 myndir, 100–200 sýningar",
  fetch: fetchBioParadis,
};
