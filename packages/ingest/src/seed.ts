/**
 * Dev seed: ~60 realistic Icelandic events over the next 8 weeks, every one of them
 * through ingestEvent() via an ingest run per source.
 *
 * Date-relative: times are computed from "today" in Iceland (UTC+0, no DST). A rerun on a
 * later day produces new occurrences, and finishing each run cancels the future
 * occurrences the previous run produced but this one didn't, so nothing piles up on the site.
 * A rerun on the same day changes nothing (content hashes match).
 *
 *   pnpm db:seed
 */
import { getDb, isLocalDatabaseUrl, syncTaxonomy, type CategorySlug } from "@midar/db";
import { sql } from "drizzle-orm";
import { startIngestRun } from "./run";

// Refuse to seed a production database. NODE_ENV/VERCEL_ENV catch a production process; the
// real-data check catches a laptop whose DATABASE_URL points at production (as this repo's did).
// ALLOW_SEED=1 overrides the real-data check only, never NODE_ENV=production.
if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") {
  console.error("seed: refused, NODE_ENV/VERCEL_ENV is production. The seed is for development databases only.");
  process.exit(1);
}
if (process.env.ALLOW_SEED !== "1" && !isLocalDatabaseUrl(process.env.DATABASE_URL ?? "")) {
  const r = await getDb().execute<{ n: number }>(
    sql`select count(*)::int as n from sources where kind = 'event' and source_name not like 'seed-%'`,
  );
  const real = Number(r.rows[0]?.n ?? 0);
  if (real > 0) {
    console.error(`seed: refused, this database holds ${real} ingested events and is not on localhost (it looks like production). Set ALLOW_SEED=1 to seed it anyway.`);
    process.exit(1);
  }
}
import type { IngestEvent, IngestOccurrence, IngestVenue } from "./types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const img = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=70`;

// ---------------------------------------------------------------------------
// Time helpers (Iceland is UTC year round)

const now = new Date();
const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
const dow = now.getUTCDay(); // 0 = Sunday
// "This weekend": the coming Fri/Sat/Sun, or the current one if we're in it.
const SAT = dow === 0 ? -1 : 6 - dow;
const FRI = SAT - 1;
const SUN = SAT + 1;

type Slot = { day: number; time: string; soldOut?: boolean };
const at = (day: number, time: string, soldOut = false): Slot => ({ day, time, soldOut });
const weekly = (day: number, count: number, time: string): Slot[] =>
  Array.from({ length: count }, (_, i) => at(day + i * 7, time));

function toDate(day: number, time: string): Date {
  const [h, m] = time.split(":").map(Number);
  return new Date(today + day * DAY + h! * HOUR + m! * 60_000);
}

// ---------------------------------------------------------------------------
// Venues (17, across Reykjavík, the capital area, Akureyri and elsewhere)

type VenueDef = Omit<IngestVenue, "externalId">;
const V = {
  harpa: { name: "Harpa", address: "Austurbakki 2", postalCode: "101", city: "Reykjavík", lat: 64.1504, lng: -21.9325, description: "Tónlistar- og ráðstefnuhús við höfnina með fjóra sali.", imageUrl: img("1531058020387-3be344556be6") },
  idno: { name: "Iðnó", address: "Vonarstræti 3", postalCode: "101", city: "Reykjavík", lat: 64.1457, lng: -21.9411, description: "Sögufrægt hús við Tjörnina, notað fyrir tónleika, uppistand og dansleiki.", imageUrl: img("1514320291840-2e0a9bf2a9ae") },
  tjarnarbio: { name: "Tjarnarbíó", address: "Tjarnargata 12", postalCode: "101", city: "Reykjavík", lat: 64.1471, lng: -21.9436, description: "Heimili sjálfstæðu sviðslistanna í miðbænum.", imageUrl: img("1489599849927-2ee91cede3ba") },
  borgarleikhusid: { name: "Borgarleikhúsið", address: "Listabraut 3", postalCode: "103", city: "Reykjavík", lat: 64.1302, lng: -21.8936, description: "Stærsta leikhús landsins, með þrjú svið.", imageUrl: img("1503095396549-807759245b35") },
  thjodleikhusid: { name: "Þjóðleikhúsið", address: "Hverfisgata 19", postalCode: "101", city: "Reykjavík", lat: 64.1469, lng: -21.9325, description: "Þjóðleikhús Íslendinga frá 1950.", imageUrl: img("1585699324551-f6c309eedeca") },
  gamlabio: { name: "Gamla bíó", address: "Ingólfsstræti 2a", postalCode: "101", city: "Reykjavík", lat: 64.1464, lng: -21.9346, description: "Gamalt kvikmyndahús sem er nú tónleika- og viðburðasalur.", imageUrl: img("1507676184212-d03ab07a01bf") },
  bioparadis: { name: "Bíó Paradís", address: "Hverfisgata 54", postalCode: "101", city: "Reykjavík", lat: 64.1452, lng: -21.9268, description: "Listabíó í miðbænum með sýningar, spjall og hátíðir.", imageUrl: img("1536440136628-849c177e76a1") },
  hafnarhus: { name: "Hafnarhús", address: "Tryggvagata 17", postalCode: "101", city: "Reykjavík", lat: 64.1494, lng: -21.9416, description: "Listasafn í gömlu hafnarhúsi með samtímalist.", imageUrl: img("1518998053901-5348d3961a04") },
  laugardalsholl: { name: "Laugardalshöll", address: "Engjavegur 8", postalCode: "104", city: "Reykjavík", lat: 64.1413, lng: -21.877, description: "Íþrótta- og tónleikahöll í Laugardal.", imageUrl: img("1546519638-68e109498ffc") },
  gaukurinn: { name: "Gaukurinn", address: "Tryggvagata 22", postalCode: "101", city: "Reykjavík", lat: 64.1488, lng: -21.9395, description: "Tónleikastaður og bar með dagskrá öll kvöld.", imageUrl: img("1508700115892-45ecd05ae2ad") },
  salurinn: { name: "Salurinn", address: "Hamraborg 6", postalCode: "200", city: "Kópavogur", lat: 64.1124, lng: -21.9078, description: "Tónleikasalur með einstakan hljómburð.", imageUrl: img("1520523839897-bd0b52f945a0") },
  baejarbio: { name: "Bæjarbíó", address: "Strandgata 6", postalCode: "220", city: "Hafnarfjörður", lat: 64.0676, lng: -21.9578, description: "Gamalt bíóhús í hjarta Hafnarfjarðar.", imageUrl: img("1459749411175-04bf5292ceea") },
  hljomaholl: { name: "Hljómahöll", address: "Hjallavegur 2", postalCode: "260", city: "Reykjanesbær", lat: 63.995, lng: -22.556, description: "Tónlistarhús og Rokksafn Íslands.", imageUrl: img("1540039155733-5bb30b53aa14") },
  hof: { name: "Hof", address: "Strandgata 12", postalCode: "600", city: "Akureyri", lat: 65.6839, lng: -18.0878, description: "Menningarhús Akureyrar við Pollinn.", imageUrl: img("1504829857797-ddff29c27927") },
  graenihatturinn: { name: "Græni hatturinn", address: "Hafnarstræti 96", postalCode: "600", city: "Akureyri", lat: 65.6812, lng: -18.0905, description: "Lítill og notalegur tónleikastaður í miðbæ Akureyrar.", imageUrl: img("1493225457124-a3eb161ffa5f") },
  edinborgarhusid: { name: "Edinborgarhúsið", address: "Aðalstræti 7", postalCode: "400", city: "Ísafjörður", lat: 66.073, lng: -23.126, description: "Menningarmiðstöð Vestfjarða.", imageUrl: img("1529963183134-61a90db47eaf") },
  slaturhusid: { name: "Sláturhúsið", address: "Kaupvangur 7", postalCode: "700", city: "Egilsstaðir", lat: 65.265, lng: -14.396, description: "Menningarmiðstöð á Austurlandi í gömlu sláturhúsi.", imageUrl: img("1501281668745-f7f57925c3b4") },
} satisfies Record<string, VenueDef>;
type VenueKey = keyof typeof V;

const O = {
  hljomur: { name: "Hljómur tónleikahald", url: "https://example.com/hljomur" },
  grima: { name: "Leikfélagið Gríma", url: "https://example.com/grima" },
  hlatur: { name: "Hláturverksmiðjan", url: "https://example.com/hlatur" },
  ithrottir: { name: "Íþróttabandalagið", url: "https://example.com/ithrottir" },
  barnamenning: { name: "Barnamenning", url: "https://example.com/barnamenning" },
  listasafn: { name: "Listahúsið", url: "https://example.com/listahusid" },
  fraedsla: { name: "Fræðslusetrið", url: "https://example.com/fraedsla" },
  matarfelag: { name: "Matarfélagið", url: "https://example.com/matarfelag" },
  naeturvakt: { name: "Næturvaktin", url: "https://example.com/naeturvaktin" },
  hatidir: { name: "Hátíðafélagið", url: "https://example.com/hatidir" },
} as const;
type OrgKey = keyof typeof O;

// ---------------------------------------------------------------------------
// Events

type Price = 0 | readonly [number, number];
type Def = {
  t: string;
  d: string;
  c: CategorySlug[];
  v: VenueKey;
  o: OrgKey;
  img: string;
  s: Slot[];
  p: Price;
  pop: number;
  /** Ticket sales opened N days ago (small N = "Nýtt í sölu"). Default 30. */
  saleOpened?: number;
  /** Ticket sales open N days from now. */
  saleOpensIn?: number;
};

const I = {
  crowd: "1501386761578-eac5c94b800a",
  singer: "1493225457124-a3eb161ffa5f",
  lights: "1514525253161-7a46d19cd819",
  stageGlow: "1470229722913-7c0e2dbbafd3",
  yellowStage: "1459749411175-04bf5292ceea",
  purpleStage: "1540039155733-5bb30b53aa14",
  confetti: "1492684223066-81342ee5ff30",
  bluehands: "1516450360452-9312f5e86fc7",
  club: "1566737236500-c8ac43014a67",
  curtain: "1503095396549-807759245b35",
  micBlue: "1507676184212-d03ab07a01bf",
  stage: "1585699324551-f6c309eedeca",
  laugh: "1527224857830-43a7acc85260",
  track: "1461896836934-ffe607ba8211",
  cycling: "1517649763962-0c623066013b",
  food: "1504674900247-0877df9cc836",
  dinner: "1414235077428-338989a2e8c0",
  festivalSnow: "1533174072545-7a4b6ad7a6c3",
  hall: "1531058020387-3be344556be6",
  museum: "1554907984-15263bfd63bd",
  gallery: "1518998053901-5348d3961a04",
  classroom: "1524178232363-1fb2b075b655",
  kidPaint: "1503454537195-1dcabb73ffb9",
  kidBook: "1476234251651-f353703a034d",
  mountains: "1504829857797-ddff29c27927",
  aurora: "1529963183134-61a90db47eaf",
  micRetro: "1511671782779-c97d3d27a1d4",
  violin: "1465847899084-d164df4dedc6",
  neon: "1508700115892-45ecd05ae2ad",
  sax: "1415201364774-f6f0bb35f28f",
  roomStage: "1514320291840-2e0a9bf2a9ae",
  phoneConcert: "1501281668745-f7f57925c3b4",
  toast: "1519671482749-fd09be7ccebf",
  basketball: "1546519638-68e109498ffc",
  football: "1574629810360-7efbbe195018",
  talk: "1560439513-74b037a25d84",
  grill: "1555939594-58d7cb561ad1",
  wine: "1510812431401-41d2bd2722f3",
  festivalCrowd: "1517457373958-b7bdd4587205",
  yoga: "1544367567-0f2fcb009e0b",
  arcade: "1511512578047-dfb367046420",
  piano: "1520523839897-bd0b52f945a0",
  seats: "1489599849927-2ee91cede3ba",
  cinema: "1536440136628-849c177e76a1",
  books: "1513475382585-d06e58bcb0e0",
  lego: "1566140967404-b8b3932483f5",
  bigFestival: "1506157786151-b8491531f063",
} as const;

const defs: Def[] = [
  // Tonight
  { t: "Djasskvöld á Gauknum", d: "Tríó Önnu Lindar leikur standarda og nýtt efni í notalegri stemningu. Ókeypis inn.", c: ["tonlist", "naeturlif"], v: "gaukurinn", o: "naeturvakt", img: I.sax, s: [at(0, "21:00")], p: 0, pop: 55 },
  { t: "Uppistand í Tjarnarbíói", d: "Fjórir grínistar prófa nýtt efni fyrir veturinn. Stutt hlé og bar opinn.", c: ["uppistand"], v: "tjarnarbio", o: "hlatur", img: I.laugh, s: [at(0, "21:30"), at(7, "21:30"), at(14, "21:30")], p: [3900, 3900], pop: 72 },
  { t: "Kammertónleikar í Salnum", d: "Strengjakvartett flytur verk eftir Schubert og Jón Leifs.", c: ["tonlist"], v: "salurinn", o: "hljomur", img: I.violin, s: [at(0, "20:00", true)], p: [5900, 5900], pop: 48 },
  { t: "Plötusnúðakvöld í Iðnó", d: "Hús og diskó fram á nótt með þremur plötusnúðum.", c: ["naeturlif"], v: "idno", o: "naeturvakt", img: I.club, s: [at(0, "23:00"), at(SAT, "23:00")], p: [2500, 2500], pop: 60 },
  { t: "Kvöldganga um sögu miðbæjarins", d: "Leiðsögn um gamla Reykjavík með sögumanni. Hlý föt eru nauðsynleg.", c: ["namskeid"], v: "hafnarhus", o: "fraedsla", img: I.mountains, s: [at(0, "20:00"), at(2, "20:00")], p: [2500, 2500], pop: 30 },

  // Tomorrow
  { t: "Píanótónleikar: Chopin og Debussy", d: "Ungur píanóleikari flytur noktúrnur og prelúdíur í Norðurljósum.", c: ["tonlist"], v: "harpa", o: "hljomur", img: I.piano, s: [at(1, "19:30")], p: [4900, 7900], pop: 52 },
  { t: "Körfubolti: Valur gegn Haukum", d: "Toppslagur í úrvalsdeild karla. Húsið opnar klukkutíma fyrir leik.", c: ["ithrottir"], v: "laugardalsholl", o: "ithrottir", img: I.basketball, s: [at(1, "19:15")], p: [2500, 2500], pop: 66 },
  { t: "Vínsmökkun fyrir byrjendur", d: "Sex vín frá Evrópu og stuttur fróðleikur um hvernig á að smakka.", c: ["matur-og-drykkur", "namskeid"], v: "idno", o: "matarfelag", img: I.wine, s: [at(1, "18:00"), at(15, "18:00")], p: [8900, 8900], pop: 41 },

  // This weekend
  { t: "Vetrarhátíð í Hafnarfirði", d: "Ljósaganga, tónlist á torginu og markaður með handverki. Frítt fyrir alla.", c: ["hatidir", "fjolskyldan"], v: "baejarbio", o: "hatidir", img: I.festivalSnow, s: [at(FRI, "17:00"), at(SAT, "13:00"), at(SUN, "13:00")], p: 0, pop: 80 },
  { t: "Rokktónleikar í Hljómahöll", d: "Þrjár hljómsveitir af Suðurnesjum spila á einu kvöldi.", c: ["tonlist"], v: "hljomaholl", o: "hljomur", img: I.purpleStage, s: [at(SAT, "20:30")], p: [4900, 4900], pop: 58 },
  { t: "Brúðuleikhús: Litla gula hænan", d: "Klassíska sagan í nýrri brúðuuppfærslu fyrir börn frá tveggja ára aldri.", c: ["leikhus", "fjolskyldan"], v: "tjarnarbio", o: "barnamenning", img: I.kidBook, s: [at(SAT, "13:00", true), at(SUN, "13:00"), at(SAT + 7, "13:00"), at(SUN + 7, "13:00")], p: [2900, 2900], pop: 75 },
  { t: "Tónleikar á Græna hattinum", d: "Söngvaskáld að norðan kynnir nýja plötu með fullri hljómsveit.", c: ["tonlist"], v: "graenihatturinn", o: "hljomur", img: I.singer, s: [at(FRI, "21:00", true), at(SAT, "21:00")], p: [4500, 4500], pop: 64 },
  { t: "Leiðsögn um haustsýninguna", d: "Sýningarstjóri gengur með gestum um haustsýningu Hafnarhúss.", c: ["syningar"], v: "hafnarhus", o: "listasafn", img: I.gallery, s: [at(SUN, "14:00"), at(SUN + 14, "14:00")], p: 0, pop: 35 },
  { t: "Fjölskyldujóga", d: "Rólegur jógatími fyrir foreldra og börn. Dýnur á staðnum.", c: ["fjolskyldan", "ithrottir"], v: "salurinn", o: "barnamenning", img: I.yoga, s: [at(SUN, "10:30"), at(SUN + 7, "10:30"), at(SUN + 14, "10:30")], p: [1500, 1500], pop: 33 },
  { t: "Matarmarkaður í Hörpu", d: "Smáframleiðendur af öllu landinu selja ost, brauð, kjöt og sætindi.", c: ["matur-og-drykkur", "fjolskyldan"], v: "harpa", o: "matarfelag", img: I.food, s: [at(SAT, "11:00"), at(SUN, "11:00")], p: 0, pop: 77 },
  { t: "Leikjakvöld fyrir fullorðna", d: "Spilakassar, borðspil og pizzur. Komdu með vinahópinn.", c: ["naeturlif"], v: "gamlabio", o: "naeturvakt", img: I.arcade, s: [at(FRI, "20:00")], p: [1900, 1900], pop: 38 },

  // Theatre
  { t: "Mávurinn", d: "Ný uppfærsla á verki Tsjekhovs um ást, list og vonbrigði.", c: ["leikhus"], v: "borgarleikhusid", o: "grima", img: I.curtain, s: [at(2, "19:30"), at(4, "19:30", true), at(9, "19:30"), at(11, "19:30"), at(16, "19:30")], p: [6900, 8900], pop: 85 },
  { t: "Söngleikurinn Vetrarljós", d: "Íslenskur söngleikur um fjölskyldu sem flytur í lítið þorp úti á landi.", c: ["leikhus"], v: "thjodleikhusid", o: "grima", img: I.stage, s: weekly(3, 6, "19:30"), p: [7900, 9900], pop: 90, saleOpened: 2 },
  { t: "Einleikur: Síðasta vaktin", d: "Einleikur um næturvörð á spítala. Bannaður innan 14 ára.", c: ["leikhus"], v: "tjarnarbio", o: "grima", img: I.seats, s: [at(5, "20:00"), at(12, "20:00")], p: [4900, 4900], pop: 44 },
  { t: "Dansverk: Hreyfing", d: "Nýtt dansverk sem fléttar saman nútímadans og raftónlist.", c: ["leikhus"], v: "borgarleikhusid", o: "grima", img: I.bluehands, s: [at(10, "20:00"), at(17, "20:00")], p: [5900, 5900], pop: 39 },
  { t: "Gamanleikur á Akureyri", d: "Farsi um brúðkaup sem fer algjörlega úr böndunum.", c: ["leikhus"], v: "hof", o: "grima", img: I.curtain, s: [at(6, "20:00"), at(13, "20:00"), at(20, "20:00")], p: [5900, 6900], pop: 57 },
  { t: "Jólasýning fyrir alla fjölskylduna", d: "Fjölskyldusýning með söng og dansi sem kemur öllum í jólaskap.", c: ["leikhus", "fjolskyldan"], v: "thjodleikhusid", o: "barnamenning", img: I.kidPaint, s: weekly(28, 4, "14:00"), p: [4900, 6900], pop: 70, saleOpensIn: 5 },

  // Music
  { t: "Sinfónískir kvikmyndatónleikar", d: "Kvikmyndatónlist í flutningi fullskipaðrar hljómsveitar í Eldborg.", c: ["tonlist"], v: "harpa", o: "hljomur", img: I.hall, s: [at(8, "19:30"), at(9, "19:30")], p: [6900, 12900], pop: 88, saleOpened: 1 },
  { t: "Útgáfutónleikar í Gamla bíói", d: "Hljómsveitin Norðurljós fagnar nýrri plötu með gestum.", c: ["tonlist"], v: "gamlabio", o: "hljomur", img: I.stageGlow, s: [at(12, "21:00", true)], p: [5900, 5900], pop: 82 },
  { t: "Blúskvöld", d: "Opið blúsdjamm þar sem allir mega taka í gítarinn.", c: ["tonlist", "naeturlif"], v: "gaukurinn", o: "naeturvakt", img: I.micRetro, s: weekly(2, 6, "21:00"), p: 0, pop: 34 },
  { t: "Kórtónleikar í Eldborg", d: "Þrír kórar syngja saman íslensk þjóðlög og ný verk.", c: ["tonlist"], v: "harpa", o: "hljomur", img: I.yellowStage, s: [at(19, "17:00")], p: [3900, 3900], pop: 46 },
  { t: "Tónleikar á Ísafirði", d: "Vestfirsk hljómsveit spilar þjóðlagarokk í Edinborgarhúsinu.", c: ["tonlist"], v: "edinborgarhusid", o: "hljomur", img: I.phoneConcert, s: [at(13, "21:00")], p: [3900, 3900], pop: 29 },
  { t: "Austfirskir tónar", d: "Tónlistarfólk af Austurlandi kemur saman í Sláturhúsinu.", c: ["tonlist"], v: "slaturhusid", o: "hljomur", img: I.roomStage, s: [at(20, "20:30")], p: [3500, 3500], pop: 22 },
  { t: "Stórtónleikar í Laugardalshöll", d: "Ein stærsta hljómsveit landsins með ljósasýningu og gestasöngvurum.", c: ["tonlist"], v: "laugardalsholl", o: "hljomur", img: I.crowd, s: [at(25, "20:00", true), at(26, "20:00")], p: [9900, 14900], pop: 98, saleOpened: 3 },
  { t: "Djass í hádeginu", d: "Hálftíma djasstónleikar í hádeginu. Kaffi innifalið.", c: ["tonlist"], v: "salurinn", o: "hljomur", img: I.sax, s: weekly(4, 6, "12:15"), p: [1500, 1500], pop: 27 },
  { t: "Jólatónleikar í Hofi", d: "Hátíðleg jólalög með hljómsveit og barnakór.", c: ["tonlist", "fjolskyldan"], v: "hof", o: "hljomur", img: I.lights, s: [at(40, "16:00"), at(40, "20:00"), at(41, "16:00")], p: [5900, 8900], pop: 76, saleOpensIn: 2 },
  { t: "Raftónlistarkvöld í Hörpu", d: "Ljós, mynd og hljóð í Silfurbergi með fjórum raftónlistarmönnum.", c: ["tonlist", "naeturlif"], v: "harpa", o: "naeturvakt", img: I.lights, s: [at(15, "22:00")], p: [4900, 4900], pop: 54, saleOpened: 4 },

  // Stand-up
  { t: "Grín á Akureyri", d: "Bestu grínistar landsins í einu kvöldi fyrir norðan.", c: ["uppistand"], v: "graenihatturinn", o: "hlatur", img: I.laugh, s: [at(9, "21:00"), at(10, "21:00")], p: [4500, 4500], pop: 61 },
  { t: "Opinn hljóðnemi", d: "Nýir grínistar fá fimm mínútur á sviðinu. Skráning á staðnum.", c: ["uppistand"], v: "gaukurinn", o: "hlatur", img: I.micBlue, s: weekly(1, 7, "20:30"), p: 0, pop: 36 },
  { t: "Spunakvöld", d: "Spunaleikhópur býr til sýningu úr hugmyndum áhorfenda.", c: ["uppistand", "leikhus"], v: "idno", o: "hlatur", img: I.micRetro, s: [at(11, "20:30"), at(25, "20:30")], p: [3500, 3500], pop: 42 },
  { t: "Uppistandssýning ársins", d: "Ný klukkustundarlöng sýning sem fjallar um að verða fertugur á Íslandi.", c: ["uppistand"], v: "baejarbio", o: "hlatur", img: I.laugh, s: [at(16, "20:00", true), at(17, "20:00"), at(18, "20:00")], p: [5900, 5900], pop: 87, saleOpened: 1 },

  // Sports
  { t: "Handbolti: Valur gegn FH", d: "Stórleikur í efstu deild karla í handbolta.", c: ["ithrottir"], v: "laugardalsholl", o: "ithrottir", img: I.track, s: [at(5, "19:30")], p: [2500, 2500], pop: 68 },
  { t: "Fótbolti innanhúss: úrslitaleikur", d: "Úrslitaleikur í vetrarmóti yngri flokka. Frítt inn.", c: ["ithrottir", "fjolskyldan"], v: "laugardalsholl", o: "ithrottir", img: I.football, s: [at(SAT + 7, "12:00")], p: 0, pop: 31 },
  { t: "Hraðskákmót í Hofi", d: "Opið hraðskákmót fyrir alla aldurshópa. Skráning á staðnum.", c: ["ithrottir"], v: "hof", o: "ithrottir", img: I.hall, s: [at(12, "19:15")], p: [2000, 2000], pop: 40 },
  { t: "Jólahlaupið", d: "Fimm og tíu kílómetra hlaup í gegnum Laugardal. Jólasveinahúfur vel séðar.", c: ["ithrottir", "fjolskyldan"], v: "laugardalsholl", o: "ithrottir", img: I.track, s: [at(45, "11:00")], p: [3500, 5500], pop: 50, saleOpened: 2 },
  { t: "Hjólreiðakeppni innanhúss", d: "Hraðakeppni á þrekhjólum með keppninni varpað á stórt tjald. Áhorfendur velkomnir.", c: ["ithrottir"], v: "laugardalsholl", o: "ithrottir", img: I.cycling, s: [at(22, "18:00")], p: [1500, 1500], pop: 21 },

  // Family
  { t: "Lego smiðja fyrir krakka", d: "Byggjum borg saman úr þúsundum kubba. Fyrir sex til tólf ára.", c: ["fjolskyldan", "namskeid"], v: "hafnarhus", o: "barnamenning", img: I.lego, s: [at(SAT + 7, "11:00"), at(SAT + 14, "11:00")], p: [1500, 1500], pop: 58 },
  { t: "Sögustund á laugardegi", d: "Lesið upp úr nýjum barnabókum. Kakó og kex fyrir alla.", c: ["fjolskyldan"], v: "edinborgarhusid", o: "barnamenning", img: I.kidBook, s: weekly(SAT, 4, "11:00"), p: 0, pop: 25 },
  { t: "Málað með börnunum", d: "Skapandi listasmiðja þar sem börn og foreldrar mála saman.", c: ["fjolskyldan", "syningar"], v: "slaturhusid", o: "barnamenning", img: I.kidPaint, s: [at(SUN + 7, "13:00")], p: [1000, 1000], pop: 23 },
  { t: "Barnabíó: teiknimyndasyrpa", d: "Íslenskar og norrænar teiknimyndir fyrir yngstu áhorfendurna.", c: ["fjolskyldan"], v: "bioparadis", o: "barnamenning", img: I.cinema, s: weekly(SUN, 4, "12:00"), p: [1200, 1200], pop: 37 },

  // Exhibitions
  { t: "Opnun: Ljós og myrkur", d: "Samsýning tíu listamanna um íslenska skammdegið. Léttar veitingar.", c: ["syningar"], v: "hafnarhus", o: "listasafn", img: I.museum, s: [at(6, "17:00")], p: 0, pop: 47, saleOpened: 1 },
  { t: "Norðurljósasýning", d: "Ljósmyndir og myndbönd af norðurljósum yfir Íslandi.", c: ["syningar"], v: "hof", o: "listasafn", img: I.aurora, s: weekly(2, 8, "12:00"), p: [1500, 1500], pop: 44 },
  { t: "Ljósmyndasýning: Landið", d: "Landslagsljósmyndir frá öllum landshlutum.", c: ["syningar"], v: "edinborgarhusid", o: "listasafn", img: I.mountains, s: [at(3, "16:00"), at(10, "16:00")], p: 0, pop: 19 },
  { t: "Listamannaspjall", d: "Myndlistarkona ræðir verk sín og vinnuferlið.", c: ["syningar", "namskeid"], v: "hafnarhus", o: "listasafn", img: I.gallery, s: [at(13, "18:00")], p: 0, pop: 24 },

  // Courses
  { t: "Námskeið í íslenskri matargerð", d: "Lærðu að elda plokkfisk, rúgbrauð og kleinur frá grunni.", c: ["namskeid", "matur-og-drykkur"], v: "idno", o: "matarfelag", img: I.dinner, s: [at(8, "17:30"), at(22, "17:30")], p: [14900, 14900], pop: 35 },
  { t: "Ljósmyndanámskeið: norðurljós", d: "Kvöldnámskeið um stillingar og myndatöku í myrkri. Taktu með þér myndavél.", c: ["namskeid"], v: "hof", o: "fraedsla", img: I.aurora, s: [at(14, "19:00")], p: [12900, 12900], pop: 32, saleOpened: 2 },
  { t: "Fyrirlestur: Saga Reykjavíkur", d: "Sagnfræðingur fer yfir þróun borgarinnar frá landnámi til dagsins í dag.", c: ["namskeid"], v: "harpa", o: "fraedsla", img: I.talk, s: [at(7, "12:00")], p: 0, pop: 28 },
  { t: "Bókaklúbbur í Bíó Paradís", d: "Rætt um bók mánaðarins og kvikmyndina sem byggð er á henni.", c: ["namskeid"], v: "bioparadis", o: "fraedsla", img: I.books, s: [at(18, "19:30")], p: [1500, 1500], pop: 20 },
  { t: "Vinnustofa í lagasmíðum", d: "Tveggja daga vinnustofa fyrir lagahöfunda á öllum stigum.", c: ["namskeid", "tonlist"], v: "hljomaholl", o: "fraedsla", img: I.classroom, s: [at(SAT + 14, "10:00"), at(SUN + 14, "10:00")], p: [24900, 24900], pop: 26 },

  // Food and drink
  { t: "Grillkvöld á Gauknum", d: "Grillað kjöt og grænmeti, lifandi tónlist og góður félagsskapur.", c: ["matur-og-drykkur"], v: "gaukurinn", o: "matarfelag", img: I.grill, s: [at(9, "18:30")], p: [7900, 7900], pop: 30 },
  { t: "Matarkvöld með norðlenskum kokki", d: "Fimm rétta matseðill úr hráefni úr Eyjafirði.", c: ["matur-og-drykkur"], v: "hof", o: "matarfelag", img: I.dinner, s: [at(16, "19:00", true)], p: [14900, 14900], pop: 49 },
  { t: "Bjórsmökkun með bruggara", d: "Smakkaðu sex íslenska bjóra og fáðu að heyra söguna á bak við þá.", c: ["matur-og-drykkur", "naeturlif"], v: "gamlabio", o: "matarfelag", img: I.toast, s: [at(11, "19:00"), at(32, "19:00")], p: [6900, 6900], pop: 43, saleOpened: 3 },

  // Nightlife
  { t: "Diskókvöld", d: "Diskó og fönk frá áttunda áratugnum. Klæðaburður í stíl vel séður.", c: ["naeturlif"], v: "idno", o: "naeturvakt", img: I.confetti, s: [at(SAT + 7, "23:00")], p: [2900, 2900], pop: 53 },
  { t: "Karókíkvöld", d: "Syngdu uppáhaldslagið þitt með hljómsveit á bak við þig.", c: ["naeturlif"], v: "gaukurinn", o: "naeturvakt", img: I.neon, s: weekly(3, 6, "21:00"), p: 0, pop: 41 },

  // Festivals
  { t: "Tónlistarhátíð í vetrarbyrjun", d: "Þrír dagar, fimm svið og yfir fjörutíu hljómsveitir í miðbæ Reykjavíkur.", c: ["hatidir", "tonlist"], v: "harpa", o: "hatidir", img: I.festivalCrowd, s: [at(33, "18:00"), at(34, "18:00"), at(35, "16:00")], p: [19900, 24900], pop: 95, saleOpened: 1 },
  { t: "Jólamarkaður á Akureyri", d: "Handverk, heitt kakó og jólasöngvar í miðbæ Akureyrar.", c: ["hatidir", "fjolskyldan", "matur-og-drykkur"], v: "hof", o: "hatidir", img: I.festivalSnow, s: [at(SAT + 21, "12:00"), at(SUN + 21, "12:00")], p: 0, pop: 62 },
  { t: "Kvikmyndahátíð Bíó Paradísar", d: "Vika af nýjum norrænum kvikmyndum með spjalli við leikstjóra.", c: ["hatidir"], v: "bioparadis", o: "hatidir", img: I.cinema, s: [at(21, "18:00"), at(22, "18:00"), at(23, "18:00"), at(24, "18:00")], p: [1800, 9900], pop: 59 },
  { t: "Áramótahátíð í Laugardalshöll", d: "Stærsta áramótapartý landsins með plötusnúðum og ljósasýningu.", c: ["hatidir", "naeturlif"], v: "laugardalsholl", o: "hatidir", img: I.bigFestival, s: [at(54, "22:00")], p: [9900, 9900], pop: 79, saleOpensIn: 10 },
];

// ---------------------------------------------------------------------------
// Build ingest payloads

const SOURCES = ["seed-midasala", "seed-dagskra"] as const;

function buildEvent(def: Def, index: number): IngestEvent {
  const source = SOURCES[index % SOURCES.length]!;
  const externalId = `e${String(index + 1).padStart(2, "0")}`;
  const ticketBase = `https://example.com/${source}/${externalId}`;
  const onSaleAt =
    def.saleOpensIn !== undefined
      ? new Date(today + def.saleOpensIn * DAY + 10 * HOUR)
      : new Date(today - (def.saleOpened ?? 30) * DAY + 10 * HOUR);
  const [min, max] = def.p === 0 ? [0, 0] : def.p;
  const occurrences: IngestOccurrence[] = def.s
    .filter((slot) => slot.day >= 0)
    .map((slot, i) => {
      const startsAt = toDate(slot.day, slot.time);
      return {
        startsAt,
        endsAt: new Date(startsAt.getTime() + 2 * HOUR),
        priceMin: min,
        priceMax: max,
        ticketUrl: def.p === 0 ? undefined : `${ticketBase}?syning=${i + 1}`,
        soldOut: slot.soldOut ?? false,
        onSaleAt: def.p === 0 ? undefined : onSaleAt,
      };
    });
  const venue = V[def.v];
  const org = O[def.o];
  return {
    source,
    externalId,
    url: ticketBase,
    title: def.t,
    description: def.d,
    imageUrl: img(def.img),
    isFree: def.p === 0,
    priceMin: min,
    priceMax: max,
    popularity: def.pop,
    // Each source has its own id for the same venue; ingest merges them by name.
    venue: { ...venue, externalId: `${source}:${def.v}` },
    organizer: { ...org, externalId: `${source}:${def.o}` },
    categories: def.c.map((slug) => ({ slug })),
    occurrences,
    raw: { seed: true, externalId },
    isSeed: true,
  };
}

const payloads = defs.map(buildEvent);

await syncTaxonomy();
for (const source of SOURCES) {
  const run = await startIngestRun(source, undefined, { flagNewVenues: false });
  for (const e of payloads.filter((p) => p.source === source)) await run.ingest(e);
  const s = await run.finish();
  console.log(
    `${source}: ${s.created} new, ${s.updated} updated, ${s.unchanged} unchanged, ${s.cancelledOccurrences} stale occurrences cancelled`,
  );
}
console.log(`seed: ${payloads.length} events`);
