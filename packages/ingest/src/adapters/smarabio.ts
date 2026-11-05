import { decodeEntities, stripHtml, truncate } from "../text";
import type { IngestEvent, IngestOccurrence, IngestVenue } from "../types";
import { cinemaCategories, inCinemaHorizon } from "./cinema";
import type { Adapter, AdapterContext } from "./types";

/**
 * Smárabíó (Smáralind, Kópavogur), a Webflow site. `/bio` lists every film with poster, title and
 * the dates of its first showings (a nested Webflow collection, `data-date="D/M/YYYY"`), but no
 * times. Each film page carries all its showings as `.show-item` elements (date, time, screen,
 * booking link) and a schema.org Movie in JSON-LD with the synopsis. So: one list request, then
 * one film page per film that has a showing in the next 14 days. The cinema's own site.
 */

const BASE = "https://www.smarabio.is";
const VENUE: IngestVenue = {
  name: "Smárabíó",
  address: "Hagasmári 1",
  postalCode: "201",
  city: "Kópavogur",
  lat: 64.10137,
  lng: -21.88466,
  url: BASE,
};

function dmy(s: string): Date | undefined {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s.trim());
  return m ? new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]))) : undefined;
}

type Listed = { slug: string; title: string; poster?: string; dates: Date[] };

/**
 * Two collection lists on /bio: the "by movie" list (`.movies_collection-item`: link, poster,
 * h1 title) and the "by date" list, keyed by `fs-list-field="movieID"`, whose nested items carry
 * `data-date`. Titles come from the first, dates from the second.
 */
function parseList(html: string): Listed[] {
  const out = new Map<string, Listed>();
  for (const p of html.split(/class="movies_collection-item w-dyn-item"/).slice(1)) {
    const slug = /href="\/kvikmyndir\/([^"]+)"/.exec(p)?.[1];
    const title = decodeEntities(/fs-list-field="title"[^>]*>([^<]*)</.exec(p)?.[1] ?? "").trim();
    if (!slug || !title || out.has(slug)) continue;
    const poster = /<img src="(https:\/\/[^"]+)" alt="CMS Image"/.exec(p)?.[1];
    out.set(slug, { slug, title, poster, dates: [] });
  }
  const parts = html.split(/<div fs-list-field-value="([^"]+)" fs-list-field="movieID"/);
  for (let i = 1; i < parts.length; i += 2) {
    const film = out.get(parts[i]!);
    if (!film) continue;
    film.dates.push(...[...parts[i + 1]!.matchAll(/data-date="([^"]+)"/g)].map((m) => dmy(m[1]!)).filter((d): d is Date => !!d));
  }
  return [...out.values()];
}

function movieLd(html: string): { description?: string; image?: string } {
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const j = JSON.parse(m[1]!.replace(/[\r\n\t]+/g, " ")) as { "@type"?: string; description?: string; image?: string | string[] };
      if (j["@type"] === "Movie") return { description: j.description, image: Array.isArray(j.image) ? j.image[0] : j.image };
    } catch {
      // fall through to the rich text below
    }
  }
  const rich = /<div class="w-richtext">([\s\S]*?)<\/div>/.exec(html)?.[1];
  return { description: rich ? stripHtml(rich) : undefined };
}

export async function* fetchSmarabio(ctx: AdapterContext): AsyncGenerator<IngestEvent> {
  const listed = parseList(await ctx.http.getText(`${BASE}/bio`));
  const today = Date.UTC(ctx.now.getUTCFullYear(), ctx.now.getUTCMonth(), ctx.now.getUTCDate());
  const showing = listed.filter((f) => f.dates.some((d) => d.getTime() >= today && inCinemaHorizon(new Date(d.getTime() + 23 * 3_600_000), ctx.now)));
  ctx.log(`${listed.length} films listed, ${showing.length} with showings in the next 14 days`);
  if (listed.length === 0) throw new Error("smarabio.is /bio had no films (markup changed?)");

  let yielded = 0;
  for (const f of showing) {
    if (Date.now() > ctx.deadline - 10_000) {
      ctx.markPartial("deadline reached before all film pages were read");
      return;
    }
    const url = `${BASE}/kvikmyndir/${f.slug}`;
    let html: string;
    try {
      html = await ctx.http.getText(url);
    } catch (err) {
      ctx.log(`film page failed for ${f.slug}: ${err instanceof Error ? err.message : String(err)}`);
      ctx.markPartial("a film page failed");
      continue;
    }
    const occurrences: IngestOccurrence[] = [];
    const seen = new Set<number>();
    const screens = new Set<string>();
    for (const m of html.matchAll(/<div class="show-item w-dyn-item"([^>]*)>/g)) {
      const a = m[1]!;
      if (!a.includes(`data-movie-ref="${f.slug}"`)) continue;
      const day = dmy(/data-show-date="([^"]+)"/.exec(a)?.[1] ?? "");
      const t = /data-show-time="(\d{1,2}):(\d{2})"/.exec(a);
      if (!day || !t) continue;
      const startsAt = new Date(day.getTime() + Number(t[1]) * 3_600_000 + Number(t[2]) * 60_000);
      if (!inCinemaHorizon(startsAt, ctx.now) || seen.has(startsAt.getTime())) continue;
      seen.add(startsAt.getTime());
      const screen = decodeEntities(/data-show-screen="([^"]*)"/.exec(a)?.[1] ?? "").trim();
      if (screen) screens.add(screen);
      occurrences.push({ startsAt, ticketUrl: decodeEntities(/data-booking-url="([^"]+)"/.exec(a)?.[1] ?? "") || undefined });
    }
    if (occurrences.length === 0) continue;
    const ld = movieLd(html);
    const description = ld.description ? decodeEntities(ld.description).replace(/\s+/g, " ").trim() : undefined;
    const ev: IngestEvent = {
      source: smarabio.name,
      externalId: f.slug,
      title: f.title,
      url,
      description: truncate(description, 2000),
      imageUrl: f.poster ?? ld.image,
      venue: VENUE,
      categories: cinemaCategories([f.title, /isl\.? tal|ísl\.? tal/i.test(f.title) ? "fjölskyld" : undefined]),
      kind: "film",
      film: { dubbed: /isl\.? tal|ísl\.? tal/i.test(f.title) },
      occurrences,
      raw: { slug: f.slug, title: f.title, screens: [...screens] },
    };
    yielded++;
    yield ev;
    if (ctx.limit && yielded >= ctx.limit) return;
  }
}

export const smarabio: Adapter = {
  name: "smarabio.is",
  label: "Smárabíó",
  homepage: `${BASE}/bio`,
  method: "html",
  contentPolicy: "full",
  policyReason: "Bíóið sjálft kynnir eigin sýningar.",
  description: "Sýningartímar Smárabíós næstu 14 daga: myndalistinn á /bio og síða hverrar myndar sem er í sýningu; ein mynd = einn viðburður.",
  expectedEvents: "15–30 myndir, 200–500 sýningar",
  fetch: fetchSmarabio,
};
