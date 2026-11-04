import { festivals, getDb, type Database } from "@midar/db";
import { sql } from "drizzle-orm";

/**
 * Festivals: curated rows (created here or in the admin) and the rule that links events to them.
 * Auto-linking matches `match_pattern` (a case-insensitive regex) against title and description
 * for events with a showing between the festival's first day minus one and last day plus one, so
 * the opening-eve and closing-day partner shows come along. Off-venue events are flagged by title.
 * Links are only ever added here; an admin removes wrong ones by hand, and a removed link is not
 * re-added because the admin clears the pattern or edits it.
 */

export type FestivalDef = {
  slug: string;
  name: string;
  startsOn: string;
  endsOn: string;
  url?: string;
  description?: string;
  heroImageUrl?: string;
  matchPattern?: string;
};

export const KNOWN_FESTIVALS: FestivalDef[] = [
  {
    slug: "iceland-airwaves-2026",
    name: "Iceland Airwaves 2026",
    startsOn: "2026-11-05",
    endsOn: "2026-11-07",
    url: "https://icelandairwaves.is",
    description:
      "Tónlistarhátíðin Iceland Airwaves í miðborg Reykjavíkur: þrír dagar af nýrri tónlist á tónleikastöðum borgarinnar, og off-venue dagskrá í plötubúðum, kaffihúsum og börum þar sem aðgangur er yfirleitt ókeypis.",
    matchPattern: "airwaves|\\mIA ?26\\M|^IA (off-venue|x )|off-venue",
  },
];

const OFF_VENUE = "off-?venue|off venue";

/** Creates (or updates the dates, name and pattern of) the known festivals. Never touches admin-edited text if already set. */
export async function ensureFestivals(db: Database = getDb(), defs: FestivalDef[] = KNOWN_FESTIVALS): Promise<string[]> {
  const ids: string[] = [];
  for (const f of defs) {
    const [row] = await db
      .insert(festivals)
      .values({ ...f })
      .onConflictDoUpdate({
        target: festivals.slug,
        set: {
          startsOn: f.startsOn,
          endsOn: f.endsOn,
          url: sql`coalesce(${festivals.url}, excluded.url)`,
          description: sql`coalesce(${festivals.description}, excluded.description)`,
          heroImageUrl: sql`coalesce(${festivals.heroImageUrl}, excluded.hero_image_url)`,
          matchPattern: sql`coalesce(${festivals.matchPattern}, excluded.match_pattern)`,
        },
      })
      .returning({ id: festivals.id });
    ids.push(row!.id);
  }
  return ids;
}

/** Links matching events to one festival (or all current ones). Returns how many links were added. */
export async function autoLinkFestivals(db: Database = getDb(), festivalId?: string): Promise<number> {
  const only = festivalId ? sql`and f.id = ${festivalId}` : sql`and f.ends_on >= current_date - 1`;
  const r = await db.execute(sql`
    insert into festival_events (festival_id, event_id, off_venue)
    select f.id, e.id, e.title ~* ${OFF_VENUE}
    from festivals f
    join events e on (e.title ~* f.match_pattern or coalesce(e.description, '') ~* f.match_pattern)
    where f.match_pattern is not null and f.match_pattern <> '' ${only}
      and not e.is_seed and e.status <> 'cancelled'
      and exists (
        select 1 from event_occurrences o where o.event_id = e.id and o.status <> 'cancelled'
          and o.starts_at >= f.starts_on - interval '1 day' and o.starts_at < f.ends_on + interval '2 days')
    on conflict do nothing`);
  return r.rowCount ?? 0;
}
