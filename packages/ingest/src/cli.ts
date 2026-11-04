/**
 * Run adapters from the command line.
 *
 *   pnpm ingest -- all
 *   pnpm ingest -- tix.is --limit 20
 *   pnpm ingest -- grapevine.is --dry-run
 *   pnpm ingest -- dedupe [source]      re-run duplicate detection over every event of a source (or all)
 *   pnpm ingest -- --list
 */
import { getDb, sources } from "@midar/db";
import { eq } from "drizzle-orm";
import { dedupeEvents } from "./dedupe";
import { ADAPTERS } from "./registry";
import { runSource } from "./runner";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? (args[i + 1] ?? "") : undefined;
};
const has = (name: string) => args.includes(name);

if (has("--list") || args.length === 0) {
  for (const a of ADAPTERS) console.log(`${a.name.padEnd(26)} ${a.method.padEnd(8)} ${a.label} — ${a.description}`);
  if (args.length === 0) console.log("\nUsage: pnpm ingest -- <source|all> [--limit N] [--dry-run]");
  process.exit(0);
}

const positional = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--limit");
const target = positional[0]!;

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
const limit = flag("--limit") ? Number(flag("--limit")) : undefined;
const dryRun = has("--dry-run");
const json = has("--json");
const names = target === "all" ? ADAPTERS.map((a) => a.name) : [target];

let failed = false;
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
  if (report.status === "failed") failed = true;
  console.log(JSON.stringify({ ...report, log: undefined }, null, 2));
}
process.exit(failed ? 1 : 0);
