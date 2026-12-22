import { eventDuplicates, events, getDb, type Database } from "@midar/db";
import { and, eq, or, sql } from "drizzle-orm";
import { getAdapter } from "./registry";
import { translationScore } from "./glossary";
import { dice, normalizeTitle, titleContains, titleLanguage } from "./text";
import { venueKey } from "./venues";

/**
 * Cross-source duplicate detection. For each event touched by a run, look at events from
 * other sources with an occurrence within 36 hours of one of its upcoming occurrences.
 *   - title ≥ 0.92 similar, same venue, a start time within 15 minutes: merged automatically
 *   - title ≥ 0.70 similar (or ≥ 0.85 with no venue to compare): queued for admin review
 * Strong signals merge even when the titles differ, because the place and the clock agree
 * (never at an "Óþekktur staður" placeholder, which is a town or street, not a venue):
 *   - "contains": same venue, a start within 5 minutes and one title is the whole-word start of
 *     the other ("ANOK" and "ANOK – Iceland Airwaves PARTNER EVENT @ Hallgrímskirkja"). Any
 *     sources, including one source that listed the event twice.
 *   - "translation": one title Icelandic and the other English, from two different sources of one
 *     family (Adapter.family), same venue, at least 2 showings at the same times covering half the
 *     shorter list, and unambiguous both ways: no other listing in the first one's language shares
 *     two showings with the second, and the first has no other such partner. Libraries and
 *     galleries run several things at once, so a time match alone is not enough.
 *   One-off pairs (one showing each, same minute, unique both ways) and ambiguous or cross-family
 *   pairs with 2+ shared showings go to the review queue instead.
 * The loose title-only rule never compares a source with itself.
 *   - "long-running": both listings run for a week or more at the same real venue (or one source
 *     named the other's title as its venue), their date ranges overlap by at least half of the
 *     shorter, and the titles agree: one is contained in the other once combined titles are split
 *     at " / ", " | " or " – " ("Heimur íslenskrar tónlistar | Ævintýraleg tónlistarsaga í Hörpu"),
 *     or they are a translation by the glossary. Exhibitions get listed by the venue, the city
 *     calendar and the English press with three different titles; this catches all three.
 * Merging keeps one event (prefers real over seed, admin-edited over untouched, the Icelandic
 * listing over the English one, then the older one) and moves the other's source rows,
 * occurrences, saves and categories onto it. The Icelandic title stays as title, the English
 * one is stored as title_en.
 */

type Row = {
  id: string;
  title: string;
  /** Has at least one full-policy (organizer, venue, ticketing) source. */
  full: boolean;
  venue_id: string | null;
  venue_name: string | null;
  is_seed: boolean;
  locked: number;
  created_at: string;
  sources: string[];
  starts: string[];
  placeholder: boolean;
};

const AUTO_TITLE = 0.92;
const QUEUE_TITLE = 0.7;
const QUEUE_TITLE_NO_VENUE = 0.85;
const AUTO_TIME_MS = 15 * 60_000;
const WINDOW_HOURS = 36;
const STRONG_TIME_MS = 5 * 60_000;
const TRANSLATION_OVERLAP = 0.5;
const TRANSLATION_MIN_SHARED = 2;
/** Share of the English title's words the Icelandic title accounts for (glossary.ts). */
const TRANSLATION_MIN_WORDS = 0.34;

export function sourceFamily(source: string): string {
  return getAdapter(source)?.family ?? source;
}

type Comparable = { title: string; sources: string[]; starts: string[] };

/** Title parts of a combined title: "Heimur íslenskrar tónlistar | Ævintýraleg tónlistarsaga" → both halves and the whole. */
export function titleParts(title: string): string[] {
  const parts = title.split(/\s+[|/]\s+|\s+[–—-]\s+|:\s+/).map((p) => normalizeTitle(p)).filter((p) => p.length >= 4);
  return [...new Set([normalizeTitle(title), ...parts])];
}

/** True when any part of one title is the whole-word start of any part of the other, or they translate each other. */
export function longRunningTitlesAgree(a: string, b: string): { how: string } | null {
  const pa = titleParts(a);
  const pb = titleParts(b);
  for (const x of pa) for (const y of pb) if (titleContains(x, y) || dice(x, y) >= 0.9) return { how: "title part shared" };
  const la = titleLanguage(a);
  const lb = titleLanguage(b);
  if (la !== lb && la !== "unknown" && lb !== "unknown") {
    for (const x of la === "is" ? pa : pb) for (const y of la === "is" ? pb : pa) if (translationScore(x, y) >= 0.5) return { how: "translation" };
  }
  return null;
}

const LONG_RUN_MIN_SHOWINGS = 7;

/** Overlap of two date ranges as a share of the shorter one. */
function rangeOverlap(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const [a0, a1] = [new Date(a[0]!).getTime(), new Date(a.at(-1)!).getTime()];
  const [b0, b1] = [new Date(b[0]!).getTime(), new Date(b.at(-1)!).getTime()];
  const shorter = Math.max(1, Math.min(a1 - a0, b1 - b0));
  const overlap = Math.min(a1, b1) - Math.max(a0, b0);
  return overlap <= 0 ? 0 : overlap / shorter;
}

/** How many of `a`'s starts have a start in `b` within STRONG_TIME_MS. */
export function sharedStarts(a: string[], b: string[]): number {
  const bt = b.map((x) => new Date(x).getTime());
  return a.filter((x) => {
    const t = new Date(x).getTime();
    return bt.some((y) => Math.abs(t - y) <= STRONG_TIME_MS);
  }).length;
}

export function containsMatch(a: Comparable, b: Comparable): boolean {
  return titleContains(normalizeTitle(a.title), normalizeTitle(b.title)) && closestStart(a.starts, b.starts) <= STRONG_TIME_MS;
}

/**
 * Two one-off listings at the same venue and minute whose titles open with the same name of at
 * least two words ("Daði Freyr og Sinfó – IA26 Special Event" and "Daði Freyr & The Iceland
 * Symphony Orchestra"). A ticket seller and a festival describing the same concert differently.
 */
export function sharedLeadingName(a: Comparable, b: Comparable): boolean {
  if (a.starts.length !== 1 || b.starts.length !== 1 || closestStart(a.starts, b.starts) > STRONG_TIME_MS) return false;
  // Two listings from one source are two products (a festival pass and one of its concerts), never one event.
  if (a.sources.some((x) => b.sources.includes(x))) return false;
  if (/\b(passi|pass|armband|wristband|hátíðarpassi|dagspassi)\b/i.test(`${a.title} ${b.title}`)) return false;
  const wa = normalizeTitle(a.title).split(" ").filter(Boolean);
  const wb = normalizeTitle(b.title).split(" ").filter(Boolean);
  if (wa.length < 2 || wb.length < 2) return false;
  const lead = wa.slice(0, 2).join(" ");
  return lead.length >= 6 && lead === wb.slice(0, 2).join(" ");
}

/** Icelandic and English titles from two different sources. `family` says whether those sources republish each other. */
export function translationPair(a: Comparable, b: Comparable): { family: boolean } | null {
  const la = titleLanguage(a.title);
  const lb = titleLanguage(b.title);
  if (!((la === "is" && lb === "en") || (la === "en" && lb === "is"))) return null;
  if (a.sources.some((x) => b.sources.includes(x))) return null;
  const fa = new Set(a.sources.map(sourceFamily));
  return { family: b.sources.some((x) => fa.has(sourceFamily(x))) };
}

async function loadEvent(db: Database, id: string): Promise<Row | null> {
  const r = await db.execute<Row>(sql`
    select e.id, e.title, e.venue_id, v.name as venue_name, e.is_seed, cardinality(e.locked_fields) as locked, e.created_at::text, coalesce(v.is_placeholder, false) as placeholder,
      coalesce((select array_agg(distinct s.source_name) from sources s where s.event_id = e.id), '{}') as sources,
      coalesce((select array_agg(o.starts_at::text order by o.starts_at) from event_occurrences o
                where o.event_id = e.id and o.status <> 'cancelled' and o.starts_at >= now() - interval '1 day'), '{}') as starts,
      (e.description is not null or e.image_url is not null or e.kind in ('film', 'match')) as full
    from events e left join venues v on v.id = e.venue_id where e.id = ${id}`);
  return r.rows[0] ?? null;
}

async function loadCandidates(db: Database, ev: Row): Promise<Row[]> {
  if (ev.starts.length === 0) return [];
  const starts = ev.starts.slice(0, 12);
  const from = new Date(new Date(starts[0]!).getTime() - WINDOW_HOURS * 3_600_000);
  const to = new Date(new Date(starts.at(-1)!).getTime() + WINDOW_HOURS * 3_600_000);
  const r = await db.execute<Row>(sql`
    select e.id, e.title, e.venue_id, v.name as venue_name, e.is_seed, cardinality(e.locked_fields) as locked, e.created_at::text, coalesce(v.is_placeholder, false) as placeholder,
      coalesce((select array_agg(distinct s.source_name) from sources s where s.event_id = e.id), '{}') as sources,
      coalesce((select array_agg(o2.starts_at::text order by o2.starts_at) from event_occurrences o2
                where o2.event_id = e.id and o2.status <> 'cancelled' and o2.starts_at between ${from} and ${to}), '{}') as starts,
      (e.description is not null or e.image_url is not null or e.kind in ('film', 'match')) as full
    from events e left join venues v on v.id = e.venue_id
    where e.id <> ${ev.id}
      and exists (select 1 from event_occurrences o where o.event_id = e.id and o.status <> 'cancelled' and o.starts_at between ${from} and ${to})
    order by (e.venue_id is not distinct from ${ev.venue_id}) desc
    limit 400`);
  return r.rows;
}

/**
 * Whether two listings are at the same place. An "Óþekktur staður" placeholder is a town or a street,
 * not a venue: two events there are not at the same place, so the answer is "unknown" (never merged
 * automatically, only queued when the titles are very close).
 */
export function venueMatch(a: Pick<Row, "venue_id" | "venue_name" | "title" | "placeholder">, b: Pick<Row, "venue_id" | "venue_name" | "title" | "placeholder">): "same" | "unknown" | "different" {
  if (a.placeholder || b.placeholder) return "unknown";
  if (a.venue_id && b.venue_id) {
    if (a.venue_id === b.venue_id) return "same";
    if (a.venue_name && b.venue_name && dice(venueKey(a.venue_name), venueKey(b.venue_name)) >= 0.8) return "same";
    // One source put the exhibition's name in the venue field ("Heimur íslenskrar tónlistar" at Harpa).
    if (a.venue_name && titleParts(b.title).some((p) => dice(p, normalizeTitle(a.venue_name!)) >= 0.9)) return "same";
    if (b.venue_name && titleParts(a.title).some((p) => dice(p, normalizeTitle(b.venue_name!)) >= 0.9)) return "same";
    return "different";
  }
  return "unknown";
}

function closestStart(a: string[], b: string[]): number {
  let best = Number.POSITIVE_INFINITY;
  for (const x of a) {
    const tx = new Date(x).getTime();
    for (const y of b) best = Math.min(best, Math.abs(tx - new Date(y).getTime()));
  }
  return best;
}

/** Which of two duplicates survives a merge. */
export function pickKeeper(a: Row, b: Row): [keep: Row, drop: Row] {
  if (a.is_seed !== b.is_seed) return a.is_seed ? [b, a] : [a, b];
  if ((a.locked > 0) !== (b.locked > 0)) return a.locked > 0 ? [a, b] : [b, a];
  // The organizer's listing (text, picture, film or match facts) beats a facts-only aggregator entry.
  if (a.full !== b.full) return a.full ? [a, b] : [b, a];
  const la = titleLanguage(a.title);
  const lb = titleLanguage(b.title);
  if (la !== lb && (la === "is" || lb === "is")) return la === "is" ? [a, b] : [b, a];
  return new Date(a.created_at) <= new Date(b.created_at) ? [a, b] : [b, a];
}

/** Moves everything from `dropId` onto `keepId` and deletes `dropId`. Idempotent steps (no transaction on neon-http). */
export async function mergeEvents(db: Database, keepId: string, dropId: string): Promise<void> {
  if (keepId === dropId) return;
  // The Icelandic title stays as title, the English one goes to title_en (unless an admin locked the title).
  const pair = await db.execute<{ id: string; title: string; locked: string[] }>(
    sql`select id, title, locked_fields as locked from events where id in (${keepId}, ${dropId})`,
  );
  const keep = pair.rows.find((r) => r.id === keepId);
  const drop = pair.rows.find((r) => r.id === dropId);
  if (keep && drop) {
    const lk = titleLanguage(keep.title);
    const ld = titleLanguage(drop.title);
    if (lk === "en" && ld === "is" && !keep.locked.includes("title")) {
      await db.execute(sql`update events set title = ${drop.title}, title_en = coalesce(title_en, ${keep.title}) where id = ${keepId}`);
    } else if (ld === "en" && lk !== "en") {
      await db.execute(sql`update events set title_en = coalesce(title_en, ${drop.title}) where id = ${keepId}`);
    }
  }
  await db.execute(sql`update sources set event_id = ${keepId} where event_id = ${dropId}`);
  await db.execute(sql`
    insert into event_occurrences (event_id, starts_at, ends_at, all_day, venue_id, status, price_min, price_max, ticket_url, sold_out, on_sale_at, last_seen_at)
    select ${keepId}, starts_at, ends_at, all_day, venue_id, status, price_min, price_max, ticket_url, sold_out, on_sale_at, last_seen_at
    from event_occurrences where event_id = ${dropId}
    on conflict (event_id, starts_at) do update set
      ends_at = coalesce(event_occurrences.ends_at, excluded.ends_at),
      -- A showing either source gives a clock time for has one.
      all_day = event_occurrences.all_day and excluded.all_day,
      -- Still on if either side still lists it.
      status = case when event_occurrences.status = 'cancelled' then excluded.status else event_occurrences.status end,
      price_min = coalesce(event_occurrences.price_min, excluded.price_min),
      price_max = coalesce(event_occurrences.price_max, excluded.price_max),
      ticket_url = coalesce(event_occurrences.ticket_url, excluded.ticket_url),
      on_sale_at = coalesce(event_occurrences.on_sale_at, excluded.on_sale_at),
      sold_out = event_occurrences.sold_out or excluded.sold_out,
      last_seen_at = greatest(event_occurrences.last_seen_at, excluded.last_seen_at)`);
  // Each showing keeps the sources that list it, so a later run of one source cancels only its own.
  await db.execute(sql`
    insert into occurrence_sources (occurrence_id, source_name, last_seen_at)
    select k.id, l.source_name, l.last_seen_at
    from event_occurrences d
    join occurrence_sources l on l.occurrence_id = d.id
    join event_occurrences k on k.event_id = ${keepId} and k.starts_at = d.starts_at
    where d.event_id = ${dropId}
    on conflict (occurrence_id, source_name) do update set last_seen_at = greatest(occurrence_sources.last_seen_at, excluded.last_seen_at)`);
  await db.execute(sql`
    insert into saved_events (device_id, event_id, created_at)
    select device_id, ${keepId}, created_at from saved_events where event_id = ${dropId}
    on conflict (device_id, event_id) do nothing`);
  await db.execute(sql`
    insert into event_categories (event_id, category_id)
    select ${keepId}, category_id from event_categories where event_id = ${dropId}
    on conflict do nothing`);
  await db.execute(sql`
    update events k set
      description = coalesce(k.description, d.description),
      image_url = coalesce(k.image_url, d.image_url),
      url = coalesce(k.url, d.url),
      venue_id = coalesce(k.venue_id, d.venue_id),
      organizer_id = coalesce(k.organizer_id, d.organizer_id),
      price_min = coalesce(k.price_min, d.price_min),
      price_max = coalesce(k.price_max, d.price_max),
      is_free = k.is_free or d.is_free,
      popularity = greatest(k.popularity, d.popularity),
      is_seed = k.is_seed and d.is_seed,
      kind = case when k.kind = 'event' and d.kind <> 'event' then d.kind else k.kind end,
      image_id = coalesce(k.image_id, d.image_id),
      film_id = coalesce(k.film_id, d.film_id),
      age_min = coalesce(k.age_min, d.age_min),
      accessible = coalesce(k.accessible, d.accessible),
      range_start = coalesce(k.range_start, d.range_start),
      range_end = coalesce(k.range_end, d.range_end),
      recurrence = coalesce(k.recurrence, d.recurrence),
      locked_fields = (select coalesce(array_agg(distinct f), '{}') from unnest(k.locked_fields || d.locked_fields) f)
    from events d where k.id = ${keepId} and d.id = ${dropId}`);
  // A fixture row follows its event.
  await db.execute(sql`update matches set event_id = ${keepId} where event_id = ${dropId} and not exists (select 1 from matches where event_id = ${keepId})`);
  // The losing slug (and any slug that already redirected to it) now 301s to the keeper.
  await db.execute(sql`update slug_redirects set event_id = ${keepId} where event_id = ${dropId}`);
  await db.execute(sql`
    insert into slug_redirects (from_slug, event_id) select slug, ${keepId} from events where id = ${dropId}
    on conflict (from_slug) do update set event_id = excluded.event_id`);
  await db.delete(events).where(eq(events.id, dropId));
}

/** Adds a pair to the review queue unless it is already there (pending, merged or dismissed). */
async function queuePair(db: Database, a: string, b: string, score: number, reason: string): Promise<boolean> {
  const existing = await db
    .select({ status: eventDuplicates.status })
    .from(eventDuplicates)
    .where(and(eq(eventDuplicates.eventId, a), eq(eventDuplicates.duplicateId, b)))
    .limit(1);
  if (existing.length) return false;
  await db.insert(eventDuplicates).values({ eventId: a, duplicateId: b, score, reason }).onConflictDoNothing();
  return true;
}

export type DedupeReport = { merged: number; queued: number; details: string[] };

export async function dedupeEvents(eventIds: Iterable<string>, db: Database = getDb(), log: (m: string) => void = () => {}): Promise<DedupeReport> {
  const report: DedupeReport = { merged: 0, queued: 0, details: [] };
  const gone = new Set<string>();
  for (const id of eventIds) {
    if (gone.has(id)) continue;
    const ev = await loadEvent(db, id);
    if (!ev) continue;
    const title = normalizeTitle(ev.title);
    if (title.length < 4) continue;
    const candidates = await loadCandidates(db, ev);
    const atVenue = (c: Row) => !ev.placeholder && !c.placeholder && venueMatch(ev, c) === "same";
    // Every other-language listing at this venue sharing showings with ev, for the uniqueness checks.
    const lev = titleLanguage(ev.title);
    const score = (a: Row, b: Row) => (titleLanguage(a.title) === "is" ? translationScore(a.title, b.title) : translationScore(b.title, a.title));
    const partners = candidates
      .filter((c) => atVenue(c) && translationPair(ev, c))
      .map((c) => ({ id: c.id, shared: sharedStarts(ev.starts, c.starts), words: score(ev, c) }))
      .filter((x) => x.shared > 0);
    for (const c of candidates) {
      if (gone.has(c.id)) continue;
      const vm = venueMatch(ev, c);
      const sameSource = c.sources.some((x) => ev.sources.includes(x));
      const [pa, pb] = ev.id < c.id ? [ev.id, c.id] : [c.id, ev.id];
      let merge: string | null = null;
      if (atVenue(c) && containsMatch(ev, c)) merge = "title contained, same venue and time";
      if (!merge && atVenue(c) && sharedLeadingName(ev, c)) merge = "same leading name, same venue and minute, both one-off";
      if (!merge && atVenue(c) && ev.starts.length >= LONG_RUN_MIN_SHOWINGS && c.starts.length >= LONG_RUN_MIN_SHOWINGS && rangeOverlap(ev.starts, c.starts) >= 0.5) {
        const agree = longRunningTitlesAgree(ev.title, c.title);
        if (agree) merge = `long-running at the same venue, overlapping dates, ${agree.how}`;
      }
      const tp = atVenue(c) ? translationPair(ev, c) : null;
      if (!merge && tp) {
        const shared = sharedStarts(ev.starts, c.starts);
        const shorter = Math.min(ev.starts.length, c.starts.length) || 1;
        const words = score(ev, c);
        // Unambiguous both ways: c is ev's best-worded partner by a margin, and nothing else in
        // ev's language at this venue shares a showing with c and words at least as well.
        const others = partners.filter((x) => x.id !== c.id).map((x) => x.words);
        const rivals = candidates.filter(
          (o) => o.id !== c.id && o.id !== ev.id && !gone.has(o.id) && atVenue(o) && titleLanguage(o.title) === lev && sharedStarts(o.starts, c.starts) > 0 && score(o, c) >= words,
        ).length;
        const unique = others.every((w) => w < words) && rivals === 0;
        const oneOff = ev.starts.length === 1 && c.starts.length === 1 && shared === 1;
        const timesAgree = oneOff || (shared >= TRANSLATION_MIN_SHARED && shared / shorter >= TRANSLATION_OVERLAP);
        if (tp.family && timesAgree && unique && words >= TRANSLATION_MIN_WORDS) {
          merge = `Icelandic and English listing, same venue and showings, one source family, title words ${Math.round(words * 100)}%`;
        } else if (timesAgree && (words > 0 || (oneOff && partners.length === 1 && rivals === 0))) {
          const why = shared >= TRANSLATION_MIN_SHARED ? `${shared} sameiginlegar sýningar` : "sami tími";
          if (await queuePair(db, pa, pb, 0.9, `líklega sami viðburður á íslensku og ensku: sami staður, ${why}`)) {
            report.queued++;
            report.details.push(`queued "${ev.title}" ~ "${c.title}" (Icelandic/English, ${why}${tp.family ? "" : ", different source families"})`);
          }
          continue;
        }
      }
      if (merge) {
        const [keep, drop] = pickKeeper(ev, c);
        await mergeEvents(db, keep.id, drop.id);
        gone.add(drop.id);
        report.merged++;
        const line = `merged "${drop.title}" [${drop.sources.join(",")}] into "${keep.title}" [${keep.sources.join(",")}] (${merge})`;
        report.details.push(line);
        log(line);
        if (drop.id === ev.id) break;
        continue;
      }
      if (sameSource) continue; // the loose title queue never compares a source with itself
      const sim = dice(title, normalizeTitle(c.title));
      if (sim < QUEUE_TITLE) continue;
      if (vm === "different" && sim < 0.97) continue;
      const dt = closestStart(ev.starts, c.starts);
      const [a, b] = ev.id < c.id ? [ev.id, c.id] : [c.id, ev.id];
      if (sim >= AUTO_TITLE && vm === "same" && dt <= AUTO_TIME_MS) {
        const [keep, drop] = pickKeeper(ev, c);
        await mergeEvents(db, keep.id, drop.id);
        gone.add(drop.id);
        report.merged++;
        const line = `merged "${drop.title}" [${drop.sources.join(",")}] into "${keep.title}" [${keep.sources.join(",")}] (title ${sim.toFixed(2)}, Δ ${Math.round(dt / 60_000)} min)`;
        report.details.push(line);
        log(line);
        if (drop.id === ev.id) break; // the event we were examining is gone; move on
        continue;
      }
      if (sim >= QUEUE_TITLE && (vm !== "unknown" || sim >= QUEUE_TITLE_NO_VENUE)) {
        const reason = `titill ${Math.round(sim * 100)}%, ${vm === "same" ? "sami staður" : vm === "different" ? "annar staður" : "staður óþekktur"}, ${Number.isFinite(dt) ? `${Math.round(dt / 3_600_000)} klst. á milli` : "engin sameiginleg dagsetning"}`;
        if (!(await queuePair(db, a, b, sim, reason))) continue; // already pending or dismissed
        report.queued++;
        report.details.push(`queued "${ev.title}" ~ "${c.title}" (${reason})`);
      }
    }
  }
  return report;
}

/** Admin action: resolve a queued pair. */
export async function resolveDuplicate(id: string, action: "merge" | "dismiss", db: Database = getDb()): Promise<void> {
  const [row] = await db.select().from(eventDuplicates).where(eq(eventDuplicates.id, id)).limit(1);
  if (!row) throw new Error("Tvítekning fannst ekki.");
  if (action === "dismiss") {
    await db.update(eventDuplicates).set({ status: "dismissed", resolvedAt: sql`now()` }).where(eq(eventDuplicates.id, id));
    return;
  }
  const [a, b] = await Promise.all([loadEvent(db, row.eventId), loadEvent(db, row.duplicateId)]);
  if (!a || !b) {
    await db.delete(eventDuplicates).where(or(eq(eventDuplicates.id, id), eq(eventDuplicates.eventId, row.eventId), eq(eventDuplicates.duplicateId, row.duplicateId)));
    return;
  }
  const [keep, drop] = pickKeeper(a, b);
  await mergeEvents(db, keep.id, drop.id); // the pair row cascades away with the dropped event
}
