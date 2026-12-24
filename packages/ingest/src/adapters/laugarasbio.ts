import { DAY_MS, decodeEntities, isoDate, stripHtml, truncate } from "../text";
import type { IngestEvent, IngestOccurrence, IngestVenue } from "../types";
import { CINEMA_HORIZON_DAYS, cinemaCategories, detailCache, inCinemaHorizon } from "./cinema";
import type { Adapter, AdapterContext } from "./types";

/**
 * Laugarásbíó. The front page's day tabs load `/movies/frontpagePreviews/<YYYY-MM-DD>`, a small
 * HTML fragment with every film showing that day (title, poster, times, link). One request per
 * day for the next 14 days (stopping after three empty days in a row), plus the film page once
 * per new film for its description. The cinema's own site.
 */

const BASE = "https://laugarasbio.is";
const VENUE: IngestVenue = {
  name: "Laugarásbíó",
  address: "Laugarásvegur 1",
  postalCode: "104",
  city: "Reykjavík",
  lat: 64.14858,
  lng: -21.86084,
  url: BASE,
};

type Film = { slug: string; title: string; poster?: string; occurrences: IngestOccurrence[] };

export async function* fetchLaugarasbio(ctx: AdapterContext): AsyncGenerator<IngestEvent> {
  const films = new Map<string, Film>();
  let empty = 0;
  for (let d = 0; d < CINEMA_HORIZON_DAYS; d++) {
    if (Date.now() > ctx.deadline - 30_000) {
      ctx.markPartial(`deadline reached at day ${d}`);
      break;
    }
    const day = isoDate(new Date(ctx.now.getTime() + d * DAY_MS));
    const html = await ctx.http.getText(`${BASE}/movies/frontpagePreviews/${day}`);
    const items = html.split('<div class="movie">').slice(1);
    empty = items.length === 0 ? empty + 1 : 0;
    if (empty >= 3) break;
    for (const it of items) {
      const href = /<a href="(https:\/\/laugarasbio\.is\/kvikmynd\/[^"]+)" class="title">([\s\S]*?)<\/a>/.exec(it);
      if (!href) continue;
      const slug = /\/kvikmynd\/([^/]+)/.exec(href[1]!)?.[1];
      if (!slug) continue;
      const title = decodeEntities(stripHtml(href[2]!)).trim();
      const poster = /<img [^>]*src="([^"]+)"/.exec(it)?.[1];
      const times = /<span class="times">([\s\S]*?)<\/span>/.exec(it)?.[1] ?? "";
      const film = films.get(slug) ?? { slug, title, poster, occurrences: [] };
      for (const t of times.matchAll(/(\d{1,2}):(\d{2})/g)) {
        const startsAt = new Date(`${day}T${t[1]!.padStart(2, "0")}:${t[2]}:00Z`);
        if (inCinemaHorizon(startsAt, ctx.now)) film.occurrences.push({ startsAt, ticketUrl: `${BASE}/kvikmynd/${slug}/${day}` });
      }
      films.set(slug, film);
    }
  }
  ctx.log(`${films.size} films over the next ${CINEMA_HORIZON_DAYS} days`);

  const detail = detailCache<string>(ctx, "description");
  let yielded = 0;
  for (const f of films.values()) {
    if (f.occurrences.length === 0) continue;
    const description = await detail(f.slug, async () => {
      const html = await ctx.http.getText(`${BASE}/kvikmynd/${f.slug}`);
      const d = /<div class="description">([\s\S]*?)<\/div>/.exec(html)?.[1];
      return d ? decodeEntities(stripHtml(d)).replace(/\s+/g, " ").trim() : "";
    });
    const ev: IngestEvent = {
      source: laugarasbio.name,
      externalId: f.slug,
      title: f.title,
      url: `${BASE}/kvikmynd/${f.slug}`,
      description: truncate(description || undefined, 2000),
      imageUrl: f.poster?.replace("/assets/uploads/movies/400/", "/assets/uploads/movies/600/"),
      venue: VENUE,
      categories: cinemaCategories([f.title]),
      kind: "film",
      film: { dubbed: /ísl\.?\s*tal|íslenskt tal/i.test(f.title) },
      occurrences: f.occurrences,
      raw: { slug: f.slug, title: f.title, description: description ?? null },
    };
    yielded++;
    yield ev;
    if (ctx.limit && yielded >= ctx.limit) return;
  }
}

export const laugarasbio: Adapter = {
  name: "laugarasbio.is",
  label: "Laugarásbíó",
  homepage: BASE,
  method: "html",
  contentPolicy: "full",
  policyReason: "Bíóið sjálft kynnir eigin dagskrá.",
  description: "Sýningartímar Laugarásbíós, eitt brot á dag næstu 14 daga; ein mynd = einn viðburður með öllum sýningum.",
  expectedEvents: "8–20 myndir, 100–250 sýningar",
  fetch: fetchLaugarasbio,
};
