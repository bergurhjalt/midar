import { mapCategories } from "../categories";
import { DAY_MS, decodeEntities, parseReykjavikIso, stripHtml, truncate } from "../text";
import type { IngestEvent, IngestOccurrence, IngestVenue } from "../types";
import type { Adapter, AdapterContext } from "./types";

/**
 * Iceland Airwaves, the festival's own site (WordPress). Two pages carry the programme:
 * `/schedule/` is the official timetable (one `article.ia-set` per set with an ISO start and end,
 * venue and artist link) and `/extra-events/` lists off-venue, partner and conference events
 * per day (time, title, link, place, ticket note). Artist bios and photos come from one REST
 * call per 50 artists (`wp/v2/artist?slug=…`). The organizer's own site: text and images kept.
 */

const BASE = "https://icelandairwaves.is";
const FESTIVAL = "iceland-airwaves-2026";
const TICKETS = `${BASE}/tickets/`;

/** Timetable column headings → venue names as the rest of the site knows them. */
const VENUES: Record<string, IngestVenue> = {
  "CITY HALL": { name: "Ráðhús Reykjavíkur", address: "Tjarnargata 11", postalCode: "101", city: "Reykjavík" },
  "FRÍKIRKJAN": { name: "Fríkirkjan í Reykjavík", address: "Laufásvegur 14", postalCode: "101", city: "Reykjavík" },
  "IÐNÓ": { name: "Iðnó", address: "Vonarstræti 3", postalCode: "101", city: "Reykjavík" },
  "KOLAPORT": { name: "Kolaportið", address: "Tryggvagata 19", postalCode: "101", city: "Reykjavík" },
  "LEMMY": { name: "Lemmy", address: "Austurstræti 16", postalCode: "101", city: "Reykjavík" },
  "NASA": { name: "NASA", address: "Thorvaldsensstræti 2", postalCode: "101", city: "Reykjavík" },
  "ROSENBERG": { name: "Café Rosenberg", address: "Klapparstígur 27", postalCode: "101", city: "Reykjavík" },
};

/** Place names on the extra-events page that differ from the venue's usual name. */
const ALIASES: Record<string, IngestVenue> = {
  "BÍO PARADÍS": { name: "Bíó Paradís", address: "Hverfisgata 54", postalCode: "101", city: "Reykjavík" },
  "BÍÓ PARADÍS": { name: "Bíó Paradís", address: "Hverfisgata 54", postalCode: "101", city: "Reykjavík" },
  "HARPA": { name: "Harpa", address: "Austurbakki 2", postalCode: "101", city: "Reykjavík" },
  "LÆKJARTORG SQUARE": { name: "Lækjartorg", city: "Reykjavík" },
};

function venueFor(label: string): IngestVenue {
  const key = label.trim().toUpperCase();
  if (VENUES[key]) return VENUES[key];
  if (ALIASES[key]) return ALIASES[key];
  const name = label.trim().replace(/\b\w+/g, (w) => (w === w.toUpperCase() && w.length > 3 ? w[0] + w.slice(1).toLowerCase() : w));
  return { name };
}

type Artist = { slug: string; content?: { rendered?: string }; _embedded?: { "wp:featuredmedia"?: { source_url?: string }[] } };

type Set = { id: string; day: string; venue: string; start: Date; end?: Date; artist: string; href?: string; slug?: string };

function parseSchedule(html: string): Set[] {
  const sets: Set[] = [];
  for (const m of html.matchAll(/<article class="ia-set[^"]*"([^>]*)>([\s\S]*?)<\/article>/g)) {
    const attrs = m[1]!;
    const body = m[2]!;
    const id = /data-event-id="([^"]+)"/.exec(attrs)?.[1];
    const venue = decodeEntities(/data-venue="([^"]+)"/.exec(attrs)?.[1] ?? "");
    const day = /data-festival-day="([^"]+)"/.exec(attrs)?.[1] ?? "";
    const times = [...body.matchAll(/<time datetime="([^"]+)"/g)].map((t) => parseReykjavikIso(t[1]) ?? new Date(Number.NaN));
    const a = /<h4 class="ia-artist">([\s\S]*?)<\/h4>/.exec(body)?.[1] ?? "";
    const href = /href="([^"]+)"/.exec(a)?.[1];
    const artist = decodeEntities(stripHtml(a)).trim();
    const start = times[0];
    if (!id || !artist || !start || Number.isNaN(start.getTime())) continue;
    const end = times[1] && !Number.isNaN(times[1].getTime()) && times[1] > start ? times[1] : undefined;
    const slug = href ? /\/artist\/([^/?#]+)/.exec(href)?.[1]?.toLowerCase() : undefined;
    sets.push({ id, day, venue, start, end, artist, href, slug });
  }
  return sets;
}

const MONTHS_EN = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

type Extra = { day: Date; time: string; title: string; href?: string; place?: string; ticket?: string };

/** `/extra-events/`: an h2 per day ("Thursday November 5"), then icon-list items: clock, title link, map pin, ticket note. */
function parseExtras(html: string, now: Date): Extra[] {
  const out: Extra[] = [];
  let day: Date | undefined;
  let cur: Partial<Extra> | undefined;
  const flush = () => {
    if (cur?.day && cur.time && cur.title) out.push(cur as Extra);
    cur = undefined;
  };
  const re = /<h2 class="elementor-heading-title[^>]*>([\s\S]*?)<\/h2>|<li class="elementor-icon-list-item[^>]*>([\s\S]*?)<\/li>/g;
  for (const m of html.matchAll(re)) {
    if (m[1] !== undefined) {
      const h = decodeEntities(stripHtml(m[1])).trim();
      const d = /([a-z]+)\s+(\d{1,2})$/i.exec(h);
      const month = d ? MONTHS_EN.indexOf(d[1]!.toLowerCase()) : -1;
      if (d && month >= 0) {
        flush();
        let year = now.getUTCFullYear();
        if (month < now.getUTCMonth() - 6) year++;
        day = new Date(Date.UTC(year, month, Number(d[2])));
      }
      continue;
    }
    if (!day) continue;
    const li = m[2]!;
    const icon = /fa-([a-z-]+)/.exec(li)?.[1];
    const text = decodeEntities(stripHtml(li)).replace(/\s+/g, " ").trim();
    if (icon === "clock") {
      flush();
      cur = { day, time: text };
    } else if (!icon && cur && !cur.title) {
      cur.title = text;
      cur.href = /href="([^"]+)"/.exec(li)?.[1];
    } else if (icon === "map-pin" && cur) cur.place = text;
    else if (icon === "ticket-alt" && cur) cur.ticket = text;
  }
  flush();
  return out;
}

function at(day: Date, hm: string | undefined): Date | undefined {
  const m = /^(\d{1,2})[:.](\d{2})$/.exec(hm?.trim() ?? "");
  return m ? new Date(day.getTime() + Number(m[1]) * 3_600_000 + Number(m[2]) * 60_000) : undefined;
}

export async function* fetchIcelandAirwaves(ctx: AdapterContext): AsyncGenerator<IngestEvent> {
  const cutoff = ctx.now.getTime() - 6 * 3_600_000;
  const sets = parseSchedule(await ctx.http.getText(`${BASE}/schedule/`)).filter((s) => s.start.getTime() >= cutoff);
  ctx.log(`${sets.length} upcoming sets on the timetable`);

  let extras: Extra[] = [];
  try {
    extras = parseExtras(await ctx.http.getText(`${BASE}/extra-events/`), ctx.now);
    ctx.log(`${extras.length} extra-event slots`);
  } catch (err) {
    ctx.log(`extra events failed: ${err instanceof Error ? err.message : String(err)}`);
    ctx.markPartial("extra events page failed");
  }

  // Artist bios and photos, 50 slugs per REST call.
  const artists = new Map<string, Artist>();
  const slugs = [...new Set(sets.map((s) => s.slug).filter((s): s is string => !!s))];
  for (let i = 0; i < slugs.length; i += 50) {
    if (Date.now() > ctx.deadline - 10_000) break;
    try {
      const batch = slugs.slice(i, i + 50).join(",");
      const list = await ctx.http.getJson<Artist[]>(
        `${BASE}/wp-json/wp/v2/artist?slug=${encodeURIComponent(batch)}&per_page=100&_fields=slug,content,_links,_embedded&_embed=wp:featuredmedia`,
      );
      for (const a of list) artists.set(a.slug.toLowerCase(), a);
    } catch (err) {
      ctx.log(`artist lookup failed, continuing without: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  let yielded = 0;
  for (const s of sets) {
    const a = s.slug ? artists.get(s.slug) : undefined;
    const bio = a?.content?.rendered ? decodeEntities(stripHtml(a.content.rendered)).replace(/\s+/g, " ").trim() : "";
    const venue = venueFor(s.venue);
    const ev: IngestEvent = {
      source: icelandairwaves.name,
      externalId: s.id,
      title: s.artist,
      url: s.href ?? `${BASE}/schedule/`,
      description: truncate([`Iceland Airwaves 2026, ${venue.name}. Armband þarf.`, bio].filter(Boolean).join("\n\n"), 2000),
      imageUrl: a?._embedded?.["wp:featuredmedia"]?.[0]?.source_url,
      venue,
      festival: FESTIVAL,
      categories: mapCategories(["tónleikar", "airwaves"]),
      occurrences: [{ startsAt: s.start, endsAt: s.end, ticketUrl: TICKETS }],
      raw: { id: s.id, day: s.day, venue: s.venue, artist: s.artist, slug: s.slug },
    };
    yielded++;
    yield ev;
    if (ctx.limit && yielded >= ctx.limit) return;
  }

  // Extra events: the same title at the same place on several days is one event with several showings.
  const groups = new Map<string, { first: Extra; occ: IngestOccurrence[] }>();
  for (const x of extras) {
    const [t1, t2] = x.time.split(/\s*[-–]\s*/);
    const startsAt = at(x.day, t1);
    if (!startsAt || startsAt.getTime() < cutoff) continue;
    let endsAt = at(x.day, t2);
    if (endsAt && endsAt <= startsAt) endsAt = new Date(endsAt.getTime() + DAY_MS);
    const key = `${x.title.toLowerCase()}|${(x.place ?? "").toLowerCase()}`;
    const g = groups.get(key) ?? { first: x, occ: [] };
    g.occ.push({ startsAt, endsAt, ticketUrl: x.href });
    groups.set(key, g);
  }
  for (const [key, { first, occ }] of groups) {
    const ev: IngestEvent = {
      source: icelandairwaves.name,
      externalId: `extra:${key}`,
      title: first.title,
      url: first.href ?? `${BASE}/extra-events/`,
      description: [`Iceland Airwaves 2026${first.place ? `, ${first.place}` : ""}.`, first.ticket ? `${first.ticket}.` : ""].filter(Boolean).join(" "),
      venue: first.place && !/multiple/i.test(first.place) ? venueFor(first.place) : undefined,
      festival: FESTIVAL,
      categories: mapCategories([first.title, "airwaves"]),
      occurrences: occ,
      raw: { title: first.title, place: first.place, ticket: first.ticket, href: first.href },
    };
    yielded++;
    yield ev;
    if (ctx.limit && yielded >= ctx.limit) return;
  }
}

export const icelandairwaves: Adapter = {
  name: "icelandairwaves.is",
  label: "Iceland Airwaves",
  homepage: `${BASE}/schedule/`,
  method: "html",
  contentPolicy: "full",
  policyReason: "Hátíðin sjálf kynnir eigin dagskrá og listamenn.",
  description: "Tímatafla Iceland Airwaves (hvert sett sér viðburður) og aukaviðburðir utan dagskrár, auk REST-kalls fyrir kynningartexta og myndir listamanna.",
  expectedEvents: "100–170 viðburðir í kringum hátíðina, annars 0",
  fetch: fetchIcelandAirwaves,
};
