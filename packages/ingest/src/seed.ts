/**
 * Prufugögn. Idempotent: keyrðu tvisvar og fjöldi raða helst óbreyttur.
 *   pnpm db:seed
 */
import { ingestEvent } from "./upsert";
import type { IngestEvent } from "./types";

const DAY = 24 * 60 * 60 * 1000;
// Fastir tímar (miðnætti UTC í dag + X) svo endurkeyrsla gefi sömu starts_at.
const base = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z").getTime();
const at = (days: number, hourUtc: number) => new Date(base + days * DAY + hourUtc * 60 * 60 * 1000);

const harpa = { externalId: "v-harpa", name: "Harpa", address: "Austurbakki 2", postalCode: "101", city: "Reykjavík" };
const idno = { externalId: "v-idno", name: "Iðnó", address: "Vonarstræti 3", postalCode: "101", city: "Reykjavík" };
const hof = { externalId: "v-hof", name: "Hof", address: "Strandgata 12", postalCode: "600", city: "Akureyri" };

const titles = [
  ["Síðdegistónleikar", harpa, "tonlist"],
  ["Uppistand á fimmtudegi", idno, "uppistand"],
  ["Djasskvöld", harpa, "tonlist"],
  ["Barnaleikrit", hof, "leikhus"],
  ["Ljóðakvöld", idno, "bokmenntir"],
  ["Kórtónleikar", hof, "tonlist"],
] as const;

const seed: IngestEvent[] = titles.map(([title, venue, cat], i) => ({
  source: "seed",
  externalId: `e-${i + 1}`,
  title,
  venue,
  organizer: { externalId: "o-demo", name: "Prufuskipuleggjandi" },
  categories: [{ slug: cat }],
  priceMin: i % 3 === 0 ? undefined : 2900 + i * 500,
  isFree: i % 3 === 0,
  // Hver viðburður fær 4 sýningar, eina á viku.
  occurrences: [0, 7, 14, 21].map((w) => ({ startsAt: at(i + w + 1, 19 + (i % 2)) })),
}));

let created = 0;
let updated = 0;
let unchanged = 0;
for (const e of seed) {
  const r = await ingestEvent(e);
  if (r.unchanged) unchanged++;
  else if (r.created) created++;
  else updated++;
}
console.log(`seed: ${created} nýir, ${updated} uppfærðir, ${unchanged} óbreyttir`);
