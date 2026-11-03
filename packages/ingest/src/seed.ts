/**
 * Prufugögn: ~60 viðburðir, allir í gegnum ingestEvent() svo seed prófar sömu
 * leið og raunverulegar heimildir. Idempotent: endurkeyrsla í sömu viku breytir engu.
 *   pnpm db:seed
 *
 * Tvær gervi-heimildir („seed-midasala“ og „seed-dagskra“) lýsa sumum sömu
 * stöðunum með ólíkum external_id; staðirnir eiga að sameinast eftir nafni.
 */
import { ingestEvent } from "./upsert";
import type { IngestEvent, IngestVenue } from "./types";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Akkeri = mánudagur í núverandi viku (UTC). Tímar haldast eins alla vikuna,
// svo endurkeyrsla gefur sömu starts_at og ekkert tvítekst.
function weekAnchor(now = new Date()): number {
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const dow = (now.getUTCDay() + 6) % 7; // mán = 0
  return midnight - dow * DAY;
}
const anchor = weekAnchor();
const at = (day: number, hour: number, minute = 0) => new Date(anchor + day * DAY + hour * HOUR + minute * 60_000);

// Lítill ákvarðaður slembigjafi (mulberry32) svo gögnin séu eins í hvert sinn.
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261103);
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;

type VenueDef = Omit<IngestVenue, "externalId"> & { key: string };
const venues: VenueDef[] = [
  { key: "harpa", name: "Harpa", address: "Austurbakki 2", postalCode: "101", city: "Reykjavík", lat: 64.1504, lng: -21.9325 },
  { key: "idno", name: "Iðnó", address: "Vonarstræti 3", postalCode: "101", city: "Reykjavík", lat: 64.1457, lng: -21.9411 },
  { key: "tjarnarbio", name: "Tjarnarbíó", address: "Tjarnargata 12", postalCode: "101", city: "Reykjavík", lat: 64.1471, lng: -21.9436 },
  { key: "borgarleikhusid", name: "Borgarleikhúsið", address: "Listabraut 3", postalCode: "103", city: "Reykjavík", lat: 64.1302, lng: -21.8936 },
  { key: "thjodleikhusid", name: "Þjóðleikhúsið", address: "Hverfisgata 19", postalCode: "101", city: "Reykjavík", lat: 64.1469, lng: -21.9325 },
  { key: "gamla-bio", name: "Gamla bíó", address: "Ingólfsstræti 2a", postalCode: "101", city: "Reykjavík", lat: 64.1464, lng: -21.9346 },
  { key: "salurinn", name: "Salurinn", address: "Hamraborg 6", postalCode: "200", city: "Kópavogur", lat: 64.1124, lng: -21.9078 },
  { key: "hof", name: "Hof", address: "Strandgata 12", postalCode: "600", city: "Akureyri", lat: 65.6839, lng: -18.0878 },
  { key: "bio-paradis", name: "Bíó Paradís", address: "Hverfisgata 54", postalCode: "101", city: "Reykjavík", lat: 64.1452, lng: -21.9268 },
  { key: "hafnarhus", name: "Hafnarhús", address: "Tryggvagata 17", postalCode: "101", city: "Reykjavík", lat: 64.1494, lng: -21.9416 },
];
const venueByKey = new Map(venues.map((v) => [v.key, v]));

const organizers = [
  { externalId: "o-1", name: "Tónleikafélagið" },
  { externalId: "o-2", name: "Leikhópurinn Gríma" },
  { externalId: "o-3", name: "Hláturfélag Reykjavíkur" },
  { externalId: "o-4", name: "Bókmenntahátíðin" },
  { externalId: "o-5", name: "Kvikmyndaklúbburinn" },
  { externalId: "o-6", name: "Listasafnið" },
] as const;

type Theme = {
  category: { slug: string; name: string };
  titles: readonly string[];
  venues: readonly string[];
  organizer: (typeof organizers)[number];
  hours: readonly number[];
  durationHours: number;
  price: readonly [number, number] | "free";
};

const themes: Theme[] = [
  {
    category: { slug: "tonlist", name: "Tónlist" },
    titles: ["Síðdegistónleikar", "Djasskvöld", "Kórtónleikar", "Strengjakvartett", "Útgáfutónleikar", "Píanókvöld", "Blúskvöld", "Raftónlistarkvöld"],
    venues: ["harpa", "idno", "gamla-bio", "salurinn", "hof"],
    organizer: organizers[0],
    hours: [16, 19, 20],
    durationHours: 2,
    price: [2900, 9900],
  },
  {
    category: { slug: "leikhus", name: "Leikhús" },
    titles: ["Barnaleikrit", "Gamanleikur", "Einleikur", "Nýtt íslenskt verk", "Brúðuleikhús", "Söngleikur"],
    venues: ["borgarleikhusid", "thjodleikhusid", "tjarnarbio", "hof"],
    organizer: organizers[1],
    hours: [14, 19, 20],
    durationHours: 2.5,
    price: [3900, 7900],
  },
  {
    category: { slug: "uppistand", name: "Uppistand" },
    titles: ["Uppistand á fimmtudegi", "Spunakvöld", "Opinn hljóðnemi", "Grínkvöld"],
    venues: ["idno", "tjarnarbio", "gamla-bio"],
    organizer: organizers[2],
    hours: [20, 21],
    durationHours: 1.5,
    price: [2500, 4900],
  },
  {
    category: { slug: "bokmenntir", name: "Bókmenntir" },
    titles: ["Ljóðakvöld", "Höfundaspjall", "Upplestur", "Útgáfuhóf"],
    venues: ["idno", "hafnarhus", "salurinn"],
    organizer: organizers[3],
    hours: [17, 20],
    durationHours: 1.5,
    price: "free",
  },
  {
    category: { slug: "kvikmyndir", name: "Kvikmyndir" },
    titles: ["Klassísk bíósýning", "Heimildarmynd og spjall", "Stuttmyndakvöld", "Föstudagsbíó"],
    venues: ["bio-paradis"],
    organizer: organizers[4],
    hours: [18, 20, 22],
    durationHours: 2,
    price: [1800, 2200],
  },
  {
    category: { slug: "myndlist", name: "Myndlist" },
    titles: ["Sýningaropnun", "Leiðsögn um sýningu", "Listamannaspjall"],
    venues: ["hafnarhus"],
    organizer: organizers[5],
    hours: [12, 17],
    durationHours: 1,
    price: "free",
  },
];

const EVENT_COUNT = 60;
const SOURCES = ["seed-midasala", "seed-dagskra"] as const;
const SUFFIXES = ["", " II", " – aukasýning", " í vetur", " fyrir alla"];
const usedTitles = new Map<string, number>();

function uniqueTitle(base: string): string {
  const n = usedTitles.get(base) ?? 0;
  usedTitles.set(base, n + 1);
  return n === 0 ? base : `${base}${SUFFIXES[n % SUFFIXES.length]}${n >= SUFFIXES.length ? ` ${n}` : ""}`;
}

function buildEvent(i: number): IngestEvent {
  const theme = themes[i % themes.length]!;
  const source = SOURCES[i % SOURCES.length]!;
  const venue = venueByKey.get(pick(theme.venues))!;
  const title = uniqueTitle(pick(theme.titles));

  // 1–4 sýningar; fyrsta 1–60 dögum frá akkeri, svo vikulega.
  const occurrenceCount = 1 + Math.floor(rand() * 4);
  const firstDay = 1 + Math.floor(rand() * 60);
  const hour = pick(theme.hours);
  const occurrences = Array.from({ length: occurrenceCount }, (_, k) => {
    const startsAt = at(firstDay + k * 7, hour, rand() < 0.3 ? 30 : 0);
    return {
      startsAt,
      endsAt: new Date(startsAt.getTime() + theme.durationHours * HOUR),
      status: rand() < 0.06 ? ("sold_out" as const) : undefined,
    };
  });

  const price = theme.price;
  const free = price === "free";
  const priceMin = free ? undefined : Math.round((price[0] + rand() * (price[1] - price[0])) / 100) * 100;

  return {
    source,
    externalId: `evt-${String(i + 1).padStart(3, "0")}`,
    url: `https://example.com/${source}/evt-${i + 1}`,
    title,
    description: `${title} – ${theme.category.name.toLowerCase()} í ${venue.name}.`,
    status: rand() < 0.04 ? "postponed" : "scheduled",
    isFree: free,
    priceMin,
    priceMax: priceMin ? priceMin + (rand() < 0.5 ? 0 : 2000) : undefined,
    // Hvor heimild hefur sitt eigið external_id fyrir sama stað.
    venue: { ...venue, externalId: `${source}:venue:${venue.key}` },
    organizer: { ...theme.organizer, externalId: `${source}:${theme.organizer.externalId}` },
    categories: [theme.category],
    occurrences,
    raw: { generator: "seed", index: i },
  };
}

const seed = Array.from({ length: EVENT_COUNT }, (_, i) => buildEvent(i));

let created = 0;
let updated = 0;
let unchanged = 0;
for (const e of seed) {
  const r = await ingestEvent(e);
  if (r.unchanged) unchanged++;
  else if (r.created) created++;
  else updated++;
}
console.log(`seed: ${seed.length} viðburðir → ${created} nýir, ${updated} uppfærðir, ${unchanged} óbreyttir`);
