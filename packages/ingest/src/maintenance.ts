import { categories, eventCategories, getDb, sources, type Database } from "@midar/db";
import { eq, sql } from "drizzle-orm";
import { categorize, mapCategories } from "./categories";
import { stripEditorial } from "./policy";
import { ADAPTERS } from "./registry";

/**
 * One-off and repeatable data fixes, run from the CLI.
 */

/**
 * Applies the content policy to data ingested before it existed: events linked to a facts-only
 * source lose description and image (unless an admin locked them), the raw payloads of those
 * source rows lose their text and image fields, and the content hash of every full-policy
 * source row on the same events is cleared so the next run of that source writes its own
 * description and image back.
 */
export async function stripEditorialContent(db: Database = getDb()): Promise<{ events: number; rows: number; refill: number }> {
  const facts = ADAPTERS.filter((a) => a.contentPolicy === "facts").map((a) => a.name);
  const full = ADAPTERS.filter((a) => a.contentPolicy === "full").map((a) => a.name);
  if (facts.length === 0) return { events: 0, rows: 0, refill: 0 };
  const list = sql.join(facts.map((f) => sql`${f}`), sql`, `);
  const fullList = sql.join(full.map((f) => sql`${f}`), sql`, `);
  const ev = await db.execute(sql`
    update events e set
      description = case when 'description' = any(e.locked_fields) then e.description else null end,
      image_url = case when 'imageUrl' = any(e.locked_fields) then e.image_url else null end
    where exists (select 1 from sources s where s.event_id = e.id and s.source_name in (${list}))
      and (e.description is not null or e.image_url is not null)`);
  const rows = await db.select({ id: sources.id, raw: sources.raw }).from(sources).where(sql`${sources.sourceName} in (${list}) and ${sources.kind} = 'event'`);
  for (const r of rows) await db.update(sources).set({ raw: stripEditorial(r.raw) as Record<string, unknown> }).where(eq(sources.id, r.id));
  const refill = await db.execute(sql`
    update sources s set content_hash = null
    where s.kind = 'event' and s.source_name in (${fullList})
      and exists (select 1 from sources f where f.event_id = s.event_id and f.source_name in (${list}))`);
  return { events: ev.rowCount ?? 0, rows: rows.length, refill: refill.rowCount ?? 0 };
}

/**
 * Runs the category fallback chain over every uncategorised event whose categories are not admin-locked,
 * then adds Trúarlegt to already-categorised events whose title names a church service (additive:
 * a "jólamessa" keeps Hátíðir). Categories that came from a source are never removed here.
 */
export async function recategorize(db: Database = getDb()): Promise<{ checked: number; categorised: number; religious: number }> {
  const rows = await db.execute<{ id: string; title: string; description: string | null; venue: string | null; raw: unknown }>(sql`
    select e.id, e.title, e.description, v.name as venue,
      (select s.raw from sources s where s.event_id = e.id and s.kind = 'event' order by s.first_seen_at limit 1) as raw
    from events e left join venues v on v.id = e.venue_id
    where not ('categories' = any(e.locked_fields))
      and not exists (select 1 from event_categories ec where ec.event_id = e.id)`);
  const cats = await db.select({ id: categories.id, slug: categories.slug }).from(categories);
  const bySlug = new Map(cats.map((c) => [c.slug, c.id]));
  let categorised = 0;
  for (const r of rows.rows) {
    // Labels a source kept in raw (Hvirfill tags, Kópavogur umbrella names, Norræna húsið terms) count as the source's own categories.
    const rawLabels = collectLabels(r.raw);
    const found = categorize({ categories: undefined, title: [r.title, ...rawLabels].join(" | "), venueName: r.venue, description: r.description });
    const ids = found.map((c) => bySlug.get(c.slug)).filter((x): x is string => Boolean(x));
    if (ids.length === 0) continue;
    await db.insert(eventCategories).values(ids.map((categoryId) => ({ eventId: r.id, categoryId }))).onConflictDoNothing();
    categorised++;
  }
  const religious = await addReligious(db, bySlug.get("truarlegt"));
  return { checked: rows.rows.length, categorised, religious };
}

async function addReligious(db: Database, categoryId: string | undefined): Promise<number> {
  if (!categoryId) return 0;
  const rows = await db.execute<{ id: string; title: string }>(sql`
    select e.id, e.title from events e
    where not ('categories' = any(e.locked_fields))
      and exists (select 1 from event_categories ec where ec.event_id = e.id)
      and not exists (select 1 from event_categories ec where ec.event_id = e.id and ec.category_id = ${categoryId})`);
  let n = 0;
  for (const r of rows.rows) {
    if (!mapCategories([r.title]).some((c) => c.slug === "truarlegt")) continue;
    await db.insert(eventCategories).values({ eventId: r.id, categoryId }).onConflictDoNothing();
    n++;
  }
  return n;
}

function collectLabels(raw: unknown): string[] {
  if (!raw || typeof raw !== "object") return [];
  const r = raw as Record<string, unknown>;
  const out: string[] = [];
  for (const k of ["tags", "terms", "categories", "category"]) {
    const v = r[k];
    if (Array.isArray(v)) out.push(...v.filter((x): x is string => typeof x === "string"));
    else if (typeof v === "string") out.push(v);
  }
  return out;
}

export async function uncategorisedShare(db: Database = getDb()): Promise<{ real: number; uncategorised: number }> {
  const [row] = await db
    .execute<{ real: number; uncategorised: number }>(sql`
      select count(*)::int as real,
        count(*) filter (where not exists (select 1 from event_categories ec where ec.event_id = e.id))::int as uncategorised
      from events e where not e.is_seed
        and exists (select 1 from event_occurrences o where o.event_id = e.id and o.starts_at >= now() and o.status <> 'cancelled')`)
    .then((r) => r.rows);
  return row ?? { real: 0, uncategorised: 0 };
}


export type SeedPurgeReport = { events: number; organizers: number; sourceRows: number; venueImages: number; runs: number; dryRun: boolean };

/**
 * Permanently removes the dev seed. Seed events go (occurrences, categories, saves, signals and
 * source rows cascade), and so do the fictional seed organizers once nothing else uses them, the
 * seed's venue/organizer source rows and its ingest runs. Seed venues are real places and stay,
 * but their Unsplash stand-in photos are cleared, since a stock photo labelled "Harpa" is not Harpa.
 * Events that a real source merged with a seed event have is_seed = false and are kept.
 */
export async function purgeSeed(db: Database = getDb(), opts: { dryRun?: boolean } = {}): Promise<SeedPurgeReport> {
  const count = async (q: ReturnType<typeof sql>) => Number((await db.execute<{ n: number }>(q)).rows[0]?.n ?? 0);
  const orgsQ = sql`from organizers g
    where exists (select 1 from sources s where s.organizer_id = g.id and s.source_name like 'seed-%')
      and not exists (select 1 from sources s where s.organizer_id = g.id and s.source_name not like 'seed-%')
      and not exists (select 1 from events e where e.organizer_id = g.id and not e.is_seed)`;
  const imagesQ = sql`from venues v where v.image_url like 'https://images.unsplash.com/%'`;
  const report: SeedPurgeReport = {
    events: await count(sql`select count(*)::int as n from events where is_seed`),
    organizers: await count(sql`select count(*)::int as n ${orgsQ}`),
    sourceRows: await count(sql`select count(*)::int as n from sources where source_name like 'seed-%' and kind <> 'event'`),
    venueImages: await count(sql`select count(*)::int as n ${imagesQ}`),
    runs: await count(sql`select count(*)::int as n from ingest_runs where source_name like 'seed-%'`),
    dryRun: Boolean(opts.dryRun),
  };
  if (opts.dryRun) return report;
  const orgIds = (await db.execute<{ id: string }>(sql`select g.id ${orgsQ}`)).rows.map((r) => r.id);
  await db.execute(sql`delete from events where is_seed`);
  await db.execute(sql`delete from sources where source_name like 'seed-%'`);
  if (orgIds.length) await db.execute(sql`delete from organizers where id in (${sql.join(orgIds.map((id) => sql`${id}`), sql`, `)})`);
  await db.execute(sql`update venues v set image_url = null where v.image_url like 'https://images.unsplash.com/%'`);
  await db.execute(sql`delete from ingest_runs where source_name like 'seed-%'`);
  return report;
}
