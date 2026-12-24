/**
 * Run adapters from the command line.
 *
 *   pnpm ingest -- all                 every enabled source; exits 1 only if all fail, ends with a one-line summary
 *   pnpm ingest -- tix.is --limit 20
 *   pnpm ingest -- grapevine.is --dry-run
 *   pnpm ingest -- dedupe [source]      re-run duplicate detection over every event of a source (or all)
 *   pnpm ingest -- strip-editorial      apply the content policy to data ingested before it existed
 *   pnpm ingest -- recategorize         run the category fallback over uncategorised events
 *   pnpm ingest -- cleanup-venues       placeholders, merges and auto-approvals for the review queue
 *   pnpm ingest -- purge-seed [--dry-run]   permanently delete the dev seed events (see maintenance.ts)
 *   pnpm ingest -- festivals          create the known festivals (Iceland Airwaves 2026) and link their events
 *   pnpm ingest -- importance          recompute every event's importance score
 *   pnpm ingest -- classify            set event kinds (film, match, exhibition, programme), ages, access, film posters
 *   pnpm ingest -- geocode [--limit N] drop coordinates outside Iceland, geocode venues (Nominatim), set regions
 *   pnpm ingest -- images [--limit N]  batched picture pass: feed, event page, venue, crests (not a Next.js function)
 *   pnpm ingest -- coverage            image coverage per source, category and kind
 *   pnpm ingest -- upload-local [--dry-run] [--limit N]   move pictures a run wrote to apps/events/public/media into Blob and rewrite their URLs
 *   pnpm ingest -- images-widths [--dry-run] [--limit N]   add the 320 and 640 px files to pictures stored before those widths existed
 *   pnpm ingest -- fix-data            everything a release needs after migrating: classify, geocode, images, dedupe, importance
 *   pnpm ingest -- --list
 */
import { getDb, sources, syncTaxonomy } from "@midar/db";
import { eq } from "drizzle-orm";
import { dedupeEvents } from "./dedupe";
import { purgeSeed, recategorize, stripEditorialContent, uncategorisedShare } from "./maintenance";
import { cleanupVenues, mergeAliasVenues } from "./venue-cleanup";
import { recomputeImportance } from "./importance";
import { autoLinkFestivals, ensureFestivals } from "./festivals";
import { ADAPTERS, enabledAdapters } from "./registry";
import { classifyEvents, detectAccessibility, detectAges } from "./classify";
import { fillFilmAges, fillFilmPosters, linkOrphanFilms } from "./films";
import { geocodeVenues } from "./geocode";
import { enrichImages, imageCoverage } from "./images/pipeline";
import { localMediaCount, uploadLocalMedia } from "./images/upload-local";
import { addImageWidths } from "./images/add-widths";
import { runSource } from "./runner";
import { summaryLine } from "./run-summary";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? (args[i + 1] ?? "") : undefined;
};
const has = (name: string) => args.includes(name);

if (has("--list") || args.length === 0) {
  for (const a of ADAPTERS) console.log(`${a.name.padEnd(26)} ${(a.disabled ? "disabled" : a.method).padEnd(8)} ${a.label} — ${a.disabled ?? a.description}`);
  if (args.length === 0) console.log("\nUsage: pnpm ingest -- <source|all> [--limit N] [--dry-run]");
  process.exit(0);
}

const positional = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--limit");
const target = positional[0]!;

if (target === "purge-seed") {
  console.log(JSON.stringify(await purgeSeed(getDb(), { dryRun: has("--dry-run") }), null, 2));
  process.exit(0);
}
if (target === "festivals") {
  const ids = await ensureFestivals();
  const linked = await autoLinkFestivals();
  const imp = await recomputeImportance();
  console.log(JSON.stringify({ festivals: ids.length, linked, importance: imp.updated }, null, 2));
  process.exit(0);
}
const limitFlag = flag("--limit") ? Number(flag("--limit")) : undefined;
const log = (l: string) => console.error(l);
async function classifyAll() {
  const orphans = await linkOrphanFilms();
  const kinds = await classifyEvents();
  const ages = await detectAges();
  const access = await detectAccessibility();
  const filmAges = await fillFilmAges();
  const posters = await fillFilmPosters();
  return { filmsLinked: orphans.linked, kinds: kinds.updated, ages: ages.updated, accessible: access.updated, filmAges: filmAges.updated, posters: posters.updated };
}
if (target === "classify") {
  console.log(JSON.stringify(await classifyAll(), null, 2));
  process.exit(0);
}
if (target === "geocode") {
  console.log(JSON.stringify(await geocodeVenues(getDb(), { limit: limitFlag ?? 200, deadline: Date.now() + 20 * 60_000, log }), null, 2));
  process.exit(0);
}
if (target === "images") {
  console.log(JSON.stringify(await enrichImages(getDb(), { limit: limitFlag ?? 400, deadline: Date.now() + 40 * 60_000, log }), null, 2));
  await fillFilmPosters();
  console.log(JSON.stringify(await imageCoverage(), null, 2));
  process.exit(0);
}
if (target === "upload-local") {
  const db = getDb();
  const report = await uploadLocalMedia(db, { dryRun: has("--dry-run"), limit: limitFlag, log });
  console.log(JSON.stringify({ ...report, stillLocal: await localMediaCount(db) }, null, 2));
  process.exit(0);
}
if (target === "images-widths") {
  console.log(JSON.stringify(await addImageWidths(getDb(), { dryRun: has("--dry-run"), limit: limitFlag, log }), null, 2));
  process.exit(0);
}
if (target === "coverage") {
  console.log(JSON.stringify(await imageCoverage(), null, 2));
  process.exit(0);
}
if (target === "fix-data") {
  const db = getDb();
  const out: Record<string, unknown> = {};
  out.aliasVenues = await mergeAliasVenues(db, log);
  out.classify = await classifyAll();
  out.geocode = await geocodeVenues(db, { limit: limitFlag ?? 300, deadline: Date.now() + 20 * 60_000, log });
  const ids = (await db.selectDistinct({ id: sources.eventId }).from(sources).where(eq(sources.kind, "event"))).map((r) => r.id).filter((id): id is string => Boolean(id));
  const d = await dedupeEvents(ids, db, log);
  out.dedupe = { merged: d.merged, queued: d.queued };
  out.images = await enrichImages(db, { limit: limitFlag ?? 600, deadline: Date.now() + 40 * 60_000, log });
  await fillFilmPosters();
  out.importance = await recomputeImportance(db);
  out.coverage = await imageCoverage(db);
  console.log(JSON.stringify(out, null, 2));
  process.exit(0);
}
if (target === "importance") {
  console.log(JSON.stringify(await recomputeImportance(), null, 2));
  process.exit(0);
}
if (target === "strip-editorial") {
  console.log(JSON.stringify(await stripEditorialContent(), null, 2));
  process.exit(0);
}
if (target === "recategorize") {
  await syncTaxonomy();
  const before = await uncategorisedShare();
  const r = await recategorize();
  const after = await uncategorisedShare();
  console.log(JSON.stringify({ ...r, before, after, share: `${((100 * after.uncategorised) / Math.max(1, after.real)).toFixed(1)} %` }, null, 2));
  process.exit(0);
}
if (target === "cleanup-venues") {
  console.log(JSON.stringify(await cleanupVenues(getDb(), (l) => console.error(l)), null, 2));
  process.exit(0);
}

if (target === "dedupe") {
  const db = getDb();
  const source = positional[1];
  const rows = await db
    .selectDistinct({ id: sources.eventId })
    .from(sources)
    .where(source ? eq(sources.sourceName, source) : eq(sources.kind, "event"));
  const ids = rows.map((r) => r.id).filter((id): id is string => Boolean(id));
  console.error(`dedupe over ${ids.length} event(s)${source ? ` from ${source}` : ""}`);
  const report = await dedupeEvents(ids, db, (l) => console.error(l));
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}
const limit = limitFlag;
const dryRun = has("--dry-run");
const json = has("--json");
const names = target === "all" ? enabledAdapters().map((a) => a.name) : [target];
const disabledNames = target === "all" ? ADAPTERS.filter((a) => a.disabled).map((a) => a.name) : [];

const failures: { source: string; error: string }[] = [];
for (const name of names) {
  const report = await runSource(name, {
    trigger: "cli",
    limit,
    dryRun,
    onLog: (l) => console.error(l),
    onEvent: (ev) => {
      if (json) {
        console.log(JSON.stringify(ev, null, 1));
        return;
      }
      const first = ev.occurrences[0];
      console.log(`${ev.externalId}\t${ev.title}\t${first ? first.startsAt.toISOString() : "-"}\t${ev.occurrences.length} occ\t${ev.venue?.name ?? "-"}\t${(ev.categories ?? []).map((c) => c.slug).join(",")}`);
    },
  });
  if (report.status === "failed") failures.push({ source: report.source, error: report.error ?? "failed" });
  console.log(JSON.stringify({ ...report, log: undefined }, null, 2));
}
if (target === "all") {
  // One broken source must not make the whole run look failed: exit 1 only when every source failed.
  console.error(summaryLine(names.length, failures, disabledNames));
  process.exit(names.length > 0 && failures.length === names.length ? 1 : 0);
}
process.exit(failures.length ? 1 : 0);
