import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { events, getDb, images, teams, venues, type Database, type ImageVariant } from "@midar/db";
import { and, eq, isNull, sql } from "drizzle-orm";
import { ADAPTERS } from "../registry";
import { GENERIC_IMAGE, isGenericImageUrl, isSharedAcrossEvents, largerPosterUrl, largerVisitImage, pageImageCandidates } from "./pick";
import { imageStore } from "./store";
import { fetchImageResource } from "./throttle";

/**
 * Pictures for everything. For each upcoming event without its own stored image, in this order:
 *   1. the source feed's image (events.image_url);
 *   2. the image on the event's own page or ticket page (og:image, twitter:image, JSON-LD, main image);
 *   3. film posters already arrive as the feed image (cinema adapters), crests are stored per team;
 *   4. nothing: the card draws the designed poster (title typeset), no request.
 * A venue photo is stored on the venue, never copied onto the event. Generic, logo and repeated
 * pictures (same URL or same hash on many events of one source) are rejected.
 * Every picture is downloaded once, resized to STORE_WIDTHS as WebP, measured, its average colour
 * read, and written to the image store. `images.source_url` is the identity, so a URL that failed
 * is not retried more than MAX_ATTEMPTS times.
 *
 * This pass fetches external hosts. The laptop command is `pnpm ingest -- images`. Production
 * backfill runs from the protected `/api/cron/images` route, in small batches, with the same limits.
 */

/** 320 and 640 give a 390 px phone a file near its size (cards at 72vw, 100vw); `images-widths` adds them to older pictures. */
export const STORE_WIDTHS = [320, 480, 640, 960, 1600];
const MAX_ATTEMPTS = 3;
const MAX_BYTES = 12 * 1024 * 1024;
/** Hosts whose pages we may read og:image from. Social networks stay out. */
const TICKETING_HOSTS = ["tix.is", "tickets.bioparadis.is", "sambio.is", "www.sambio.is", "smarabio.is", "www.smarabio.is", "laugarasbio.is", "graenihatturinn.is", "www.graenihatturinn.is", "internet-ticketing.com", "stubbur.is", "www.stubbur.is", "midi.is", "www.midi.is"];
const SOCIAL_HOSTS = new Set(["facebook.com", "fb.me", "instagram.com", "x.com", "twitter.com", "tiktok.com", "youtube.com", "linktr.ee"]);

export function mayReadOg(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (SOCIAL_HOSTS.has(host)) return false;
    return true;
  } catch {
    return false;
  }
}

export function isTicketingHost(url: string | null | undefined): boolean {
  try {
    const host = new URL(url ?? "").hostname;
    return TICKETING_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

/** File names that mean "the site's generic picture", whatever page they came from. */
export { GENERIC_IMAGE };

type Fetched = { buffer: Buffer; contentType: string };

async function download(url: string): Promise<Fetched> {
  const res = await fetchImageResource(url, "image/avif,image/webp,image/*,*/*;q=0.8", 30_000);
  if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status}`);
  if (res.buffer.length > MAX_BYTES) throw new Error(`too large (${res.buffer.length} bytes)`);
  if (res.buffer.length < 1000) throw new Error("too small to be a picture");
  return { buffer: res.buffer, contentType: res.contentType };
}

/** Reads the event's published image from an HTML page. Only called for hosts mayReadOg() allows. */
export async function ogImageOf(pageUrl: string): Promise<string | undefined> {
  const res = await fetchImageResource(pageUrl, "text/html", 25_000);
  if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status}`);
  return pageImageCandidates(res.text.slice(0, 400_000), res.url)[0];
}

let removals: Set<string> | undefined;

async function removedUrls(): Promise<Set<string>> {
  if (removals) return removals;
  const file = join(dirname(fileURLToPath(import.meta.url)), "../../../../docs/image-removals.txt");
  const text = await readFile(file, "utf8").catch(() => "");
  removals = new Set(
    text
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#")),
  );
  return removals;
}

function sourceLabel(sourceName: string | null | undefined): string {
  const adapter = ADAPTERS.find((a) => a.name === sourceName);
  return adapter?.label ?? sourceName ?? "source";
}

const hex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");

type WikiPhoto = { url: string; credit: string; creditUrl: string };

/**
 * The lead picture of the venue's Wikipedia article (Icelandic, then English), with the Commons
 * licence and author for the credit line. Only photos: SVGs, maps and logos are refused, and so is
 * any page that is a disambiguation or whose title does not resemble the venue name.
 */
type WikiPage = { title?: string; missing?: string; pageprops?: Record<string, string>; original?: { source: string }; pageimage?: string };

const GENERIC = new Set(["menningarhusid", "menningarhus", "the", "house", "of", "safn", "safnid", "museum", "library", "city", "borgarbokasafnid", "bokasafn", "hall", "hus", "husid", "art", "gallery", "centre", "center", "and", "og", "i", "a"]);

/** The word that tells one venue from another: "Menningarhúsið Hof" → "hof", "Borgarbókasafnið Grófinni" → "grofinni". */
function distinctive(name: string): string {
  const words = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[þ]/g, "th")
    .replace(/[ð]/g, "d")
    .replace(/[æ]/g, "ae")
    .replace(/[ö]/g, "o")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !GENERIC.has(w));
  return words.sort((x, y) => y.length - x.length)[0] ?? "";
}

async function wikiPage(lang: string, params: string): Promise<WikiPage | undefined> {
  const api = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageimages|pageprops&piprop=original|name&ppprop=disambiguation&${params}`;
  const res = await fetchImageResource(api, "application/json", 20_000);
  if (res.status < 200 || res.status >= 300) return undefined;
  const json = JSON.parse(res.text) as { query?: { pages?: Record<string, WikiPage> } };
  return Object.values(json.query?.pages ?? {})[0];
}

export async function wikimediaPhotoOf(name: string, city?: string | null): Promise<WikiPhoto | undefined> {
  const clean = name.replace(/\s*\(.*?\)\s*/g, " ").split(/\s+[-–|/]\s+|,/)[0]!.trim();
  if (clean.length < 4) return undefined;
  const key = distinctive(clean);
  if (!key) return undefined;
  for (const lang of ["is", "en"]) {
    // 1. The exact title. 2. A search for the name and town, taking the first hit that carries the distinctive word.
    let page = await wikiPage(lang, `titles=${encodeURIComponent(clean)}`);
    if (!page || page.missing !== undefined || page.pageprops?.disambiguation !== undefined || !page.original?.source) {
      const q = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&list=search&srlimit=3&srsearch=${encodeURIComponent([clean, city].filter(Boolean).join(" "))}`;
      const r = await fetchImageResource(q, "application/json", 20_000);
      const hits = r.status >= 200 && r.status < 300 ? (((JSON.parse(r.text) as { query?: { search?: { title: string }[] } }).query?.search ?? [])) : [];
      const hit = hits.find((h) => distinctive(h.title) === key || h.title.toLowerCase().includes(key));
      page = hit ? await wikiPage(lang, `titles=${encodeURIComponent(hit.title)}`) : undefined;
    }
    if (!page || page.missing !== undefined || page.pageprops?.disambiguation !== undefined || !page.original?.source || !page.pageimage) continue;
    const file = page.pageimage;
    if (/\.svg$|map|kort|logo|merki|flag|coat|skjaldar/i.test(file)) continue;
    // The page must be about the place: its title carries the venue's distinctive word.
    if (!(page.title ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/ð/g, "d").replace(/þ/g, "th").replace(/æ/g, "ae").replace(/ö/g, "o").includes(key)) continue;
    let credit = "Wikimedia Commons";
    try {
      const info = `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=extmetadata&iiextmetadatafilter=Artist|LicenseShortName|License&titles=File:${encodeURIComponent(file)}`;
      const r2 = await fetchImageResource(info, "application/json", 20_000);
      const j2 = JSON.parse(r2.text) as { query?: { pages?: Record<string, { imageinfo?: { extmetadata?: Record<string, { value: string }> }[] }> } };
      const meta = Object.values(j2.query?.pages ?? {})[0]?.imageinfo?.[0]?.extmetadata;
      const licence = meta?.LicenseShortName?.value ?? meta?.License?.value ?? "";
      if (/^(all rights|©)/i.test(licence)) continue;
      const artist = (meta?.Artist?.value ?? "").replace(/<[^>]+>/g, "").trim();
      credit = [artist, licence, "Wikimedia Commons"].filter(Boolean).join(", ");
    } catch {
      // keep the plain credit
    }
    return { url: page.original.source, credit, creditUrl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}` };
  }
  return undefined;
}

/**
 * Downloads, resizes and stores one picture. Returns the images row id, or null when the URL is
 * unusable (recorded as failed so it is not retried forever). Idempotent on source URL.
 */
export async function storeImage(db: Database, sourceUrl: string, origin: string, credit?: { credit: string; creditUrl: string }): Promise<string | null> {
  if (origin !== "crest" && (isGenericImageUrl(sourceUrl) || GENERIC_IMAGE.test(sourceUrl))) return null;
  if ((await removedUrls()).has(sourceUrl)) return null;
  const [existing] = await db.select().from(images).where(eq(images.sourceUrl, sourceUrl)).limit(1);
  if (existing?.status === "ok" && existing.variants.length) {
    // A poster stored earlier under the old 600 px floor is already a real file; keep it.
    return existing.id;
  }
  const retryable = /^(too small|banner)/.test(existing?.error ?? "");
  if (existing && existing.attempts >= MAX_ATTEMPTS && !retryable) return null;
  if (existing && retryable) {
    await db.update(images).set({ attempts: 0, status: "failed" }).where(eq(images.id, existing.id));
    existing.attempts = 0;
  }
  const store = imageStore();
  if (store.kind === "none") return null;
  const attempts = (existing?.attempts ?? 0) + 1;
  const fail = async (error: string) => {
    await db
      .insert(images)
      .values({ sourceUrl, origin, status: "failed", attempts, error: error.slice(0, 500), fetchedAt: new Date() })
      .onConflictDoUpdate({ target: images.sourceUrl, set: { status: "failed", attempts, error: error.slice(0, 500), fetchedAt: new Date() } });
    return null;
  };
  try {
    const { buffer, contentType } = await download(sourceUrl);
    const sharp = (await import("sharp")).default;
    const base = sharp(buffer, { animated: false, limitInputPixels: 80_000_000 }).rotate();
    const meta = await base.metadata();
    const width = meta.width ?? 0;
    const height = meta.height ?? 0;
    if (!width || !height) throw new Error("no dimensions");
    // Crests are drawn at 40–96 px. Event posters some sources publish at 368–400 px are still the event's picture.
    const minSide = origin === "crest" ? 48 : origin === "venue" || origin === "venue-og" || origin === "wikimedia" ? 600 : 200;
    if (width < minSide || height < minSide) throw new Error(`too small (${width}×${height})`);
    // Some ticket sites publish the event picture as a wide still (about 3:1). Venue photos stay at 2.5:1.
    const maxRatio = origin === "venue" || origin === "venue-og" || origin === "wikimedia" ? 2.5 : 4;
    if (origin !== "crest" && width / height > maxRatio) throw new Error(`banner (${width}×${height})`);
    const stats = await base.clone().resize(32, 32, { fit: "cover" }).stats();
    const dominant = `#${hex(stats.channels[0]?.mean ?? 0)}${hex(stats.channels[1]?.mean ?? 0)}${hex(stats.channels[2]?.mean ?? 0)}`;
    const key = createHash("sha1").update(sourceUrl).digest("hex").slice(0, 20);
    const variants: ImageVariant[] = [];
    let bytes = 0;
    for (const w of STORE_WIDTHS) {
      if (w > width && variants.length) break; // never upscale; keep at least one size
      const target = Math.min(w, width);
      const resized = base.clone().resize({ width: target, withoutEnlargement: true });
      const out = await resized.clone().webp({ quality: 78, effort: 4 }).toBuffer({ resolveWithObject: true });
      const url = await store.put(`${key}/${out.info.width}.webp`, out.data, "image/webp");
      variants.push({ w: out.info.width, h: out.info.height, url });
      bytes += out.data.length;
      if (origin !== "crest") {
        const avif = await resized.clone().avif({ quality: 50, effort: 4 }).toBuffer({ resolveWithObject: true });
        const avifUrl = await store.put(`${key}/${avif.info.width}.avif`, avif.data, "image/avif");
        variants.push({ w: avif.info.width, h: avif.info.height, url: avifUrl });
        bytes += avif.data.length;
      }
    }
    const row = { origin, status: "ok", width, height, dominant, variants, bytes, contentType: contentType.split(";")[0] || null, error: null, attempts, fetchedAt: new Date(), credit: credit?.credit ?? null, creditUrl: credit?.creditUrl ?? null };
    const [saved] = await db
      .insert(images)
      .values({ sourceUrl, ...row })
      .onConflictDoUpdate({ target: images.sourceUrl, set: row })
      .returning({ id: images.id });
    return saved!.id;
  } catch (err) {
    return fail(err instanceof Error ? err.message : String(err));
  }
}

export type ImageReport = { checked: number; fromFeed: number; fromOg: number; fromVenue: number; venues: number; venuesWikimedia: number; crests: number; failed: number; skipped: string | null };

type Candidate = { id: string; imageUrl: string | null; url: string | null; venueImageUrl: string | null; ticketUrl: string | null; sourceName: string | null; sourceUrl: string | null };

export type EnrichImageOpts = {
  limit?: number;
  deadline?: number;
  log?: (m: string) => void;
  /** Keep failure markers so the next batch continues. The laptop pass clears them and retries. */
  keepTried?: boolean;
  /** Only upcoming events. Crests and venue photos wait for a later pass. */
  eventsOnly?: boolean;
  /** Only club crests. Used after the event batch when time remains. */
  crestsOnly?: boolean;
};

/** Upcoming non-match events that still need a picture try: no own image, and not already marked tried. */
export async function eventsAwaitingImage(db: Database = getDb()): Promise<number> {
  const rows = await db.execute<{ n: number }>(sql`
    select count(*)::int as n
    from events e
    where e.image_id is null and e.kind <> 'match' and e.status <> 'cancelled'
      and exists (select 1 from event_occurrences o where o.event_id = e.id and o.status <> 'cancelled' and o.starts_at >= now())
      and not exists (select 1 from images i where i.source_url = 'event:' || e.id::text and i.status = 'failed' and i.attempts >= ${MAX_ATTEMPTS})`);
  return Number(rows.rows[0]?.n ?? 0);
}

/**
 * Fills events.image_id for upcoming events, venues.image_id and teams.crest_image_id, within a
 * request budget. Called from `pnpm ingest -- images` and from the production image cron.
 */
export async function enrichImages(db: Database = getDb(), opts: EnrichImageOpts = {}): Promise<ImageReport> {
  const log = opts.log ?? (() => {});
  const report: ImageReport = { checked: 0, fromFeed: 0, fromOg: 0, fromVenue: 0, venues: 0, venuesWikimedia: 0, crests: 0, failed: 0, skipped: null };
  const store = imageStore();
  if (store.kind === "none") {
    report.skipped = store.reason ?? "image store disabled";
    log(`images: skipped (${report.skipped})`);
    return report;
  }
  const deadline = opts.deadline ?? Date.now() + 120_000;
  const limit = opts.limit ?? 60;
  const outOfTime = () => Date.now() > deadline;
  // A venue photo stored on the event by an older pass is not the event's picture.
  await db.execute(sql`
    update events e set image_id = null
    from images i
    where e.image_id = i.id and i.origin in ('venue', 'venue-og', 'wikimedia')`);
  if (!opts.keepTried) await db.execute(sql`delete from images where origin = 'none' and source_url like 'event:%'`);

  // Crests first: cheap, and a match card needs both.
  const crestRows = opts.eventsOnly ? [] : await db
    .select({ id: teams.id, crestUrl: teams.crestUrl })
    .from(teams)
    .where(and(isNull(teams.crestImageId), sql`${teams.crestUrl} is not null`))
    .limit(limit);
  for (const t of crestRows) {
    if (outOfTime()) break;
    const imgId = await storeImage(db, t.crestUrl!, "crest");
    if (imgId) {
      await db.update(teams).set({ crestImageId: imgId }).where(eq(teams.id, t.id));
      report.crests++;
    } else report.failed++;
  }

  // A club's handball or basketball side gets the crest its football side has (the same club, from KSÍ).
  await db.execute(sql`
    update teams t set crest_image_id = f.crest_image_id, crest_url = coalesce(t.crest_url, f.crest_url)
    from teams f where f.sport = 'football' and f.crest_image_id is not null and t.sport <> 'football' and t.crest_image_id is null
      and (t.slug = f.slug or split_part(t.slug, '-', 1) = f.slug)`);

  // Venue photos: feed image, else og:image of the venue's own site, else a Wikimedia Commons photo.
  const venueRows = opts.eventsOnly || opts.crestsOnly ? [] : await db
    .select({ id: venues.id, imageUrl: venues.imageUrl, url: venues.url, name: venues.name, city: venues.city })
    .from(venues)
    .where(
      and(
        isNull(venues.imageId),
        eq(venues.isPlaceholder, false),
        sql`not exists (select 1 from images i where i.source_url = 'venue:' || ${venues.id}::text and i.attempts >= ${MAX_ATTEMPTS})`,
        sql`exists (select 1 from events e join event_occurrences o on o.event_id = e.id where e.venue_id = ${venues.id} and o.starts_at >= now())`,
      ),
    )
    .orderBy(sql`(select count(*) from events e join event_occurrences o on o.event_id = e.id where e.venue_id = ${venues.id} and o.starts_at >= now() and e.image_id is null) desc`)
    .limit(limit);
  for (const v of venueRows) {
    if (outOfTime()) break;
    let imgId: string | null = null;
    if (v.imageUrl) imgId = await storeImage(db, v.imageUrl, "venue");
    if (!imgId && v.url && mayReadOg(v.url)) {
      try {
        const og = await ogImageOf(v.url);
        if (og) imgId = await storeImage(db, og, "venue-og");
      } catch (err) {
        log(`venue og failed ${v.name}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    if (!imgId && !outOfTime()) {
      try {
        const wp = await wikimediaPhotoOf(v.name, v.city);
        if (wp) {
          imgId = await storeImage(db, wp.url, "wikimedia", { credit: wp.credit, creditUrl: wp.creditUrl });
          if (imgId) report.venuesWikimedia++;
        }
      } catch (err) {
        log(`wikimedia failed ${v.name}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    if (imgId) {
      await db.update(venues).set({ imageId: imgId }).where(eq(venues.id, v.id));
      report.venues++;
    } else {
      // Remember that this venue's site gave nothing, so the next run does not ask again.
      await db
        .insert(images)
        .values({ sourceUrl: `venue:${v.id}`, origin: "none", status: "failed", attempts: MAX_ATTEMPTS, error: "no venue picture", fetchedAt: new Date() })
        .onConflictDoNothing();
    }
  }

  // Festival hero pictures (small, from the festival's own site).
  const fests = opts.eventsOnly || opts.crestsOnly ? { rows: [] as { url: string }[] } : await db.execute<{ url: string }>(sql`select f.hero_image_url as url from festivals f where f.hero_image_url is not null and f.ends_on >= current_date - 30
    and not exists (select 1 from images i where i.source_url = f.hero_image_url and (i.status = 'ok' or i.attempts >= ${MAX_ATTEMPTS}))`);
  for (const f of fests.rows) {
    if (outOfTime()) break;
    await storeImage(db, f.url, "festival");
  }

  if (opts.crestsOnly) {
    log(`images: ${report.crests} crests, ${report.failed} without`);
    return report;
  }

  const sharedUrls = await sharedImageUrls(db);

  // Events.
  const rows = await db.execute<Candidate>(sql`
    select e.id, e.image_url as "imageUrl", e.url, v.image_url as "venueImageUrl",
      (select o.ticket_url from event_occurrences o where o.event_id = e.id and o.ticket_url is not null order by o.starts_at limit 1) as "ticketUrl",
      (select s.source_name from sources s where s.event_id = e.id and s.kind = 'event' order by s.first_seen_at limit 1) as "sourceName",
      (select s.url from sources s where s.event_id = e.id and s.kind = 'event' and s.url is not null order by s.first_seen_at limit 1) as "sourceUrl"
    from events e
    left join venues v on v.id = e.venue_id
    where e.image_id is null and e.kind <> 'match' and e.status <> 'cancelled'
      and exists (select 1 from event_occurrences o where o.event_id = e.id and o.status <> 'cancelled' and o.starts_at >= now())
      and not exists (select 1 from images i where i.source_url = 'event:' || e.id::text and i.status = 'failed' and i.attempts >= ${MAX_ATTEMPTS})
    order by e.importance desc
    limit ${limit}`);
  for (const ev of rows.rows) {
    if (outOfTime()) break;
    report.checked++;
    let imgId: string | null = null;
    let how: keyof ImageReport | null = null;
    const credit = { credit: sourceLabel(ev.sourceName), creditUrl: ev.url ?? ev.sourceUrl ?? "" };
    const reject = (url: string | null | undefined) => !url || isGenericImageUrl(url) || url === ev.venueImageUrl || isSharedAcrossEvents(sharedUrls.get(url) ?? 0);
    const feed = ev.imageUrl ? largerVisitImage(largerPosterUrl(ev.imageUrl)) : null;
    if (feed && !reject(feed)) {
      imgId = await storeImage(db, feed, "source", credit);
      if (!imgId && feed !== ev.imageUrl && ev.imageUrl && !reject(ev.imageUrl)) imgId = await storeImage(db, ev.imageUrl, "source", credit);
      if (imgId) how = "fromFeed";
    }
    if (!imgId) {
      for (const page of [ev.url, ev.sourceUrl, ev.ticketUrl]) {
        if (!page || !mayReadOg(page) || outOfTime()) continue;
        try {
          const og = await ogImageOf(page);
          if (og && !reject(og)) {
            imgId = await storeImage(db, largerVisitImage(largerPosterUrl(og)), "og", credit);
            if (imgId) {
              how = "fromOg";
              break;
            }
          }
        } catch (err) {
          log(`og failed ${page}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }
    if (imgId) {
      await db.update(events).set({ imageId: imgId }).where(eq(events.id, ev.id));
      if (how) report[how]++;
    } else {
      await db
        .insert(images)
        .values({ sourceUrl: `event:${ev.id}`, origin: "none", status: "failed", attempts: MAX_ATTEMPTS, error: "no picture found", fetchedAt: new Date() })
        .onConflictDoNothing();
      report.failed++;
    }
  }
  log(`images: ${report.checked} events checked, ${report.fromFeed} from feed, ${report.fromOg} from og:image, ${report.fromVenue} venue photo, ${report.venues} venues (${report.venuesWikimedia} from Wikimedia), ${report.crests} crests, ${report.failed} without`);
  return report;
}

export type CoverageRow = { group: string; total: number; withImage: number; pct: number };

/** URLs already used as the stored picture of several upcoming events. */
async function sharedImageUrls(db: Database): Promise<Map<string, number>> {
  const rows = await db.execute<{ url: string; n: number }>(sql`
    select i.source_url as url, count(distinct lower(e.title))::int as n
    from events e join images i on i.id = e.image_id
    where e.status <> 'cancelled' and i.status = 'ok'
      and exists (select 1 from event_occurrences o where o.event_id = e.id and o.status <> 'cancelled' and o.starts_at >= now())
    group by 1`);
  return new Map(rows.rows.map((r) => [r.url, Number(r.n)]));
}

/** Share of upcoming events with their own stored image (or, for matches, at least one crest), per source and per category. */
export async function imageCoverage(db: Database = getDb()): Promise<{ total: CoverageRow; bySource: CoverageRow[]; byCategory: CoverageRow[]; byKind: CoverageRow[] }> {
  const has = sql`((e.image_id is not null and exists (select 1 from images i where i.id = e.image_id and i.status = 'ok' and i.origin not in ('venue', 'venue-og', 'wikimedia'))) or exists (select 1 from matches m join teams t on t.id in (m.home_team_id, m.away_team_id) where m.event_id = e.id and t.crest_image_id is not null))`;
  const up = sql`exists (select 1 from event_occurrences o where o.event_id = e.id and o.status <> 'cancelled' and o.starts_at >= now()) and e.status <> 'cancelled'`;
  const shape = (r: { group: string; total: number; with_image: number }): CoverageRow => ({ group: r.group, total: Number(r.total), withImage: Number(r.with_image), pct: r.total ? Math.round((1000 * Number(r.with_image)) / Number(r.total)) / 10 : 0 });
  const [total] = (await db.execute<{ group: string; total: number; with_image: number }>(sql`select 'all' as "group", count(*)::int as total, count(*) filter (where ${has})::int as with_image from events e where ${up}`)).rows;
  const bySource = await db.execute<{ group: string; total: number; with_image: number }>(sql`
    select s.source_name as "group", count(distinct e.id)::int as total, count(distinct e.id) filter (where ${has})::int as with_image
    from events e join sources s on s.event_id = e.id and s.kind = 'event' where ${up} group by 1 order by 2 desc`);
  const byCategory = await db.execute<{ group: string; total: number; with_image: number }>(sql`
    select coalesce(c.slug, '(none)') as "group", count(distinct e.id)::int as total, count(distinct e.id) filter (where ${has})::int as with_image
    from events e left join event_categories ec on ec.event_id = e.id left join categories c on c.id = ec.category_id where ${up} group by 1 order by 2 desc`);
  const byKind = await db.execute<{ group: string; total: number; with_image: number }>(sql`
    select e.kind::text as "group", count(*)::int as total, count(*) filter (where ${has})::int as with_image from events e where ${up} group by 1 order by 2 desc`);
  return { total: shape(total!), bySource: bySource.rows.map(shape), byCategory: byCategory.rows.map(shape), byKind: byKind.rows.map(shape) };
}

