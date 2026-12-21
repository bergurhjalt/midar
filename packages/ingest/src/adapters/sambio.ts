import { DAY_MS, decodeEntities, stripHtml, truncate } from "../text";
import type { IngestEvent, IngestOccurrence, IngestVenue } from "../types";
import { CINEMA_HORIZON_DAYS, cinemaCategories, detailCache, inCinemaHorizon } from "./cinema";
import type { Adapter, AdapterContext } from "./types";

/**
 * Sambíóin (Kringlunni, Egilshöll, Akureyri; Álfabakki when it lists). `/showtimes` renders one
 * card per showing server-side for a day and an area (`?1636-dt=DD.MM.YYYY&1636-theatreAreaID=`):
 * time (ISO), cinema, hall, title, original title, genres, poster and the websales link.
 * Two areas (1002 höfuðborgarsvæðið, 1005 Akureyri) × 14 days = 28 requests per run, plus the
 * film page once per new film for its synopsis and running time. One event per film per cinema.
 * The cinema chain's own site; robots.txt only disallows account and websales paths, which are
 * linked, never fetched.
 */

const BASE = "https://www.sambio.is";
const AREAS = ["1002", "1005"];

const CINEMAS: Record<string, IngestVenue> = {
  kringlan: { name: "Sambíóin Kringlunni", address: "Kringlan 4-12", postalCode: "103", city: "Reykjavík", lat: 64.13041, lng: -21.89497, url: BASE },
  egilsholl: { name: "Sambíóin Egilshöll", address: "Fossaleynir 1", postalCode: "112", city: "Reykjavík", lat: 64.14596, lng: -21.77266, url: BASE },
  akureyri: { name: "Sambíóin Akureyri", address: "Ráðhústorg 8", postalCode: "600", city: "Akureyri", lat: 65.68247, lng: -18.08996, url: BASE },
  alfabakki: { name: "Sambíóin Álfabakka", address: "Álfabakki 8", postalCode: "109", city: "Reykjavík", lat: 64.10753, lng: -21.84339, url: BASE },
};

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ö/g, "o").toLowerCase().trim();

function cinemaVenue(name: string): IngestVenue {
  const key = Object.keys(CINEMAS).find((k) => fold(name).startsWith(k.slice(0, 5)));
  return key ? CINEMAS[key]! : { name: `Sambíóin ${name}`, url: BASE };
}

type Card = { eventId: string; slug: string; startsAt: Date; cinema: string; hall?: string; title: string; original?: string; genres: string[]; image?: string; rating?: string; ticketUrl?: string };

function parseCards(html: string): Card[] {
  const out: Card[] = [];
  // Labelled cards ("Forsýning" etc.) carry extra modifier classes.
  for (const c of html.split(/<div class="schedule-card schedule__item[^"]*"/).slice(1)) {
    const ev = /href="https:\/\/www\.sambio\.is\/event\/(\d+)\/([^"?]+)/.exec(c);
    const dt = /<time class="schedule-card__time[^"]*" datetime="([^"]+)"/.exec(c)?.[1];
    const cinema = /schedule-card__cinema--desktop bold">([^<]*)</.exec(c)?.[1];
    const title = /<p class="schedule-card__title bold">([^<]*)<\/p>/.exec(c)?.[1];
    if (!ev || !dt || !cinema || !title) continue;
    const startsAt = new Date(`${dt.slice(0, 19)}Z`);
    if (Number.isNaN(startsAt.getTime())) continue;
    const srcset = /data-srcset="([^"]+)"/.exec(c)?.[1];
    const img = srcset?.split(",").map((s) => s.trim().split(" ")[0]!).pop();
    out.push({
      eventId: ev[1]!,
      slug: ev[2]!,
      startsAt,
      cinema: decodeEntities(cinema).trim(),
      hall: /<p class="schedule-card__hall bold">([^<]*)<\/p>/.exec(c)?.[1]?.trim(),
      title: decodeEntities(title).trim(),
      original: decodeEntities(/schedule-card__secondary-title[^"]*">([^<]*)<\/p>/.exec(c)?.[1] ?? "").trim() || undefined,
      genres: [...c.matchAll(/<span class="schedule-card__genre">([^<]*)<\/span>/g)].map((m) => decodeEntities(m[1]!).replace(/,$/, "").trim()),
      image: img ? decodeEntities(img.startsWith("//") ? `https:${img}` : img) : undefined,
      rating: decodeEntities(stripHtml(/<div class="tag {2}schedule-card__tag">([\s\S]*?)<\/div>/.exec(c)?.[1] ?? "")).trim() || undefined,
      ticketUrl: /href="(https:\/\/www\.sambio\.is\/websales\/show\/\d+)"/.exec(c)?.[1],
    });
  }
  return out;
}

const ddmmyyyy = (d: Date) => `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${d.getUTCFullYear()}`;

type Detail = { description: string; minutes?: number };

export async function* fetchSambio(ctx: AdapterContext): AsyncGenerator<IngestEvent> {
  const cards: Card[] = [];
  outer: for (let d = 0; d < CINEMA_HORIZON_DAYS; d++) {
    for (const area of AREAS) {
      if (Date.now() > ctx.deadline - 45_000) {
        ctx.markPartial(`deadline reached at day ${d}`);
        break outer;
      }
      const day = ddmmyyyy(new Date(ctx.now.getTime() + d * DAY_MS));
      cards.push(...parseCards(await ctx.http.getText(`${BASE}/showtimes?1636-dt=${day}&1636-theatreAreaID=${area}`)));
    }
  }
  ctx.log(`${cards.length} showings over the next ${CINEMA_HORIZON_DAYS} days`);
  if (cards.length === 0) throw new Error("sambio.is showtimes had no cards (markup changed?)");

  const groups = new Map<string, { first: Card; occ: IngestOccurrence[]; seen: Set<number> }>();
  for (const c of cards) {
    if (!inCinemaHorizon(c.startsAt, ctx.now)) continue;
    const venue = cinemaVenue(c.cinema);
    const key = `${c.eventId}:${fold(venue.name).replace(/^sambioin\s*/, "").split(" ")[0]}`;
    const g = groups.get(key) ?? { first: c, occ: [], seen: new Set<number>() };
    // The same clock time can appear twice in the markup (two halls, or a repeated card). One chip per minute.
    const minute = Math.floor(c.startsAt.getTime() / 60_000);
    if (g.seen.has(minute)) continue;
    g.seen.add(minute);
    g.occ.push({ startsAt: c.startsAt, ticketUrl: c.ticketUrl });
    groups.set(key, g);
  }

  const cache = detailCache<Detail>(ctx, "detail");
  const perFilm = new Map<string, Detail | undefined>();
  let yielded = 0;
  for (const [key, { first, occ }] of groups) {
    const url = `${BASE}/event/${first.eventId}/${first.slug}`;
    let detail = perFilm.get(first.eventId);
    if (!perFilm.has(first.eventId)) {
      detail = await cache(key, async () => {
        const html = await ctx.http.getText(url);
        const text = /<div class="movie-details__description-inner">\s*<div class="text">([\s\S]*?)<\/div>/.exec(html)?.[1];
        const len = /Sýningartími<\/p>\s*<p class="movie-details__value">(?:(\d+)\s*klst)?\s*(?:(\d+)\s*mín)?/.exec(html);
        const minutes = len && (len[1] || len[2]) ? Number(len[1] ?? 0) * 60 + Number(len[2] ?? 0) : undefined;
        return { description: text ? decodeEntities(stripHtml(text)).replace(/\s+/g, " ").trim() : "", minutes };
      });
      perFilm.set(first.eventId, detail);
    }
    const venue = cinemaVenue(first.cinema);
    const occurrences = occ.map((o) => ({ ...o, endsAt: detail?.minutes ? new Date(o.startsAt.getTime() + (detail.minutes + 15) * 60_000) : undefined }));
    const facts = [first.genres.length ? first.genres.join(", ") : "", first.rating ?? ""].filter(Boolean).join(" · ");
    const original = first.original && first.original !== first.title ? first.original : undefined;
    const ev: IngestEvent = {
      source: sambio.name,
      externalId: key,
      title: first.title,
      titleEn: original,
      url,
      description: truncate([detail?.description, facts].filter(Boolean).join("\n\n") || undefined, 2000),
      imageUrl: first.image,
      venue,
      categories: cinemaCategories([first.title, ...first.genres.map((g) => (/fjölskyld|teikni/i.test(g) ? "fjölskyld" : undefined))]),
      kind: "film",
      film: { originalTitle: original, runtimeMinutes: detail?.minutes, ageRating: first.rating, genres: first.genres, dubbed: /ísl\.?\s*tal|íslenskt tal/i.test(first.title) },
      ageMin: first.rating ? (/^\d+/.test(first.rating) ? Number(/^(\d+)/.exec(first.rating)![1]) : 0) : undefined,
      occurrences,
      raw: { eventId: first.eventId, cinema: first.cinema, title: first.title, genres: first.genres, detail: detail ?? null },
    };
    yielded++;
    yield ev;
    if (ctx.limit && yielded >= ctx.limit) return;
  }
}

export const sambio: Adapter = {
  name: "sambio.is",
  label: "Sambíóin",
  homepage: `${BASE}/showtimes`,
  method: "html",
  contentPolicy: "full",
  policyReason: "Bíókeðjan sjálf kynnir eigin sýningar.",
  description: "Sýningartímar Sambíóanna (Kringlunni, Egilshöll, Akureyri) næstu 14 daga; ein mynd í hverju bíói = einn viðburður með öllum sýningum.",
  expectedEvents: "40–80 viðburðir, 400–900 sýningar",
  fetch: fetchSambio,
};
