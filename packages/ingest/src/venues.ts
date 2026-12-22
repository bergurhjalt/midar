import { getDb, sources, venues, type Database } from "@midar/db";
import { and, eq } from "drizzle-orm";
import { slugify } from "./slug";
import { dice, distanceMeters, normalize } from "./text";

export type VenueRow = { id: string; name: string; slug: string; city: string | null; lat: number | null; lng: number | null };

/** Words that differ between sources naming the same place. */
const STOP = new Set([
  "i", "a", "the", "og", "hall",
  // Town names, nominative, dative and genitive, as they get appended to venue names ("Sláturhúsið Egilsstöðum").
  "reykjavik", "reykjavikur", "kopavogs", "hafnarfjardar", "akureyrar", "gardabaejar", "mosfellsbaejar", "isafjardar", "keflavikur", "husavikur", "kopavogi", "kopavogur", "hafnarfirdi", "hafnarfjordur", "gardabae", "gardabaer", "mosfellsbae", "mosfellsbaer", "akureyri",
  "isafjordur", "isafirdi", "egilsstodum", "egilsstadir", "selfossi", "selfoss", "keflavik", "reykjanesbae", "reykjanesbaer", "husavik",
  "borgarnesi", "borgarnes", "akranesi", "akranes", "vestmannaeyjum", "vestmannaeyjar", "seydisfirdi", "seydisfjordur", "hveragerdi",
  "hvolsvelli", "hvolsvollur", "blonduosi", "blonduos", "stykkisholmi", "stykkisholmur", "eyrarbakka", "myvatni", "myvatn", "myvatnssveit",
]);
/** Generic words and endings that every church, museum or library shares; ignored when judging whether two names are the same place. */
const GENERIC_WORDS = new Set(["borgarbokasafnid", "bokasafnid", "bokasafn", "city", "library", "gallery", "galleri", "art", "museum", "of", "safnid", "safn", "kirkja", "hotel", "felagsheimilid", "husid", "leikhusid", "theatre", "salurinn", "salur"]);
const GENERIC_ENDINGS = ["kirkja", "kirkju", "safnid", "safn", "leikhusid", "leikhus", "husid", "hus", "salurinn", "salur", "bio"];

/** The distinctive part of a venue name: "Glerárkirkja" → "glerar", "Borgarbókasafnið Kringlunni" → "kringlunni". */
export function distinctKey(name: string): string {
  return venueKey(name)
    .split(" ")
    .filter((w) => !GENERIC_WORDS.has(w))
    .map((w) => {
      const end = GENERIC_ENDINGS.find((e) => w.endsWith(e) && w.length > e.length + 2);
      return end ? w.slice(0, -end.length) : w;
    })
    .join(" ");
}
/** Word prefixes dropped too ("menningarhúsið Hof" → "hof", "tónlistarhúsið Harpa" → "harpa"). */
const STOP_PREFIX = ["menningarhus", "tonlistarhus", "tonlistar", "radstefnuhus", "felagsheimili"];

/**
 * English names an English-language source uses for Icelandic institutions, folded to the key of
 * the Icelandic name. Matched after normalisation, longest first. Extend as the review queue shows new ones.
 */
const ALIASES: [string, string][] = [
  ["reykjavik city library grofin", "borgarbokasafnid grofinni"],
  ["city library grofin", "borgarbokasafnid grofinni"],
  ["gerduberg city library", "borgarbokasafnid gerdubergi"],
  ["city library gerduberg", "borgarbokasafnid gerdubergi"],
  ["arbaer city library", "borgarbokasafnid arbae"],
  ["ulfarsardalur city library", "borgarbokasafnid ulfarsardal"],
  ["city library ulfarsardalur", "borgarbokasafnid ulfarsardal"],
  ["solheimar city library", "borgarbokasafnid solheimum"],
  ["spongin city library", "borgarbokasafnid spönginni"],
  ["kringlan city library", "borgarbokasafnid kringlunni"],
  ["arbaer open air museum", "arbaejarsafn"],
  ["reykjavik museum of photography", "ljosmyndasafn reykjavikur"],
  ["museum of design and applied art", "honnunarsafn islands"],
  ["national museum of iceland", "thjodminjasafn islands"],
  ["national gallery of iceland", "listasafn islands"],
  ["einar jonsson art museum", "listasafn einars jonssonar"],
  ["the nordic house", "norraena husid"],
  ["nordic house", "norraena husid"],
  ["reykjavik art museum hafnarhus", "hafnarhus"],
  ["reykjavik art museum kjarvalsstadir", "kjarvalsstadir"],
  ["kopavogur art museum", "gerdarsafn"],
  ["la art museum", "listasafn arnesinga"],
  ["harpa concert hall", "harpa"],
  // An exhibition inside Harpa that one source lists as the venue.
  ["heimur islenskrar tonlistar", "harpa"],
  ["the world of icelandic music", "harpa"],
  ["world of icelandic music", "harpa"],
  // Grapevine's English name for Dómkirkjan (Kirkjustræti 16), so its listings join the Icelandic venue.
  ["reykjavik s lutheran cathedral", "domkirkjan i reykjavik"],
  ["reykjavik lutheran cathedral", "domkirkjan i reykjavik"],
  ["reykjavik cathedral", "domkirkjan i reykjavik"],
  ["the national theatre", "thjodleikhusid"],
  ["reykjavik city theatre", "borgarleikhusid"],
];

/** Comparable key: folded, stop words dropped, anything after " - ", ",", " / " or "(" (halls, addresses, translations) dropped. */
export function venueKey(name: string): string {
  const full = normalize(name);
  for (const [en, is] of ALIASES) if (full.startsWith(en)) return keyOf(normalize(is.normalize("NFKD")));
  const head = name.split(/\s+[-–—/]\s+|,|\s*\(/)[0] ?? name;
  return keyOf(normalize(head));
}

function keyOf(folded: string): string {
  // "Ráðhúsið" and "Ráðhús", "Sláturhúsið" and "Sláturhús": the definite article on -hús names is dropped.
  const words = folded.split(" ").filter((w) => w && !STOP.has(w) && !STOP_PREFIX.some((p) => w.startsWith(p))).map((w) => w.replace(/husid$/, "hus"));
  // Never reduce a name to nothing ("Salurinn" alone must still be matchable).
  return words.length ? words.join(" ") : folded;
}

// ---------------------------------------------------------------------------
// Things sources call a venue that are not one

/** Towns and regions that sometimes arrive alone in the venue field. Folded form → display name. */
const PLACES: Record<string, string> = {
  reykjavik: "Reykjavík",
  "reykjavik iceland": "Reykjavík",
  "reykjavik reykjavik": "Reykjavík",
  stykkisholmur: "Stykkishólmur",
  blonduos: "Blönduós",
  hveragerdi: "Hveragerði",
  hvolsvollur: "Hvolsvöllur",
  grundarfjordur: "Grundarfjörður",
  bolungarvik: "Bolungarvík",
  siglufjordur: "Siglufjörður",
  dalvik: "Dalvík",
  olafsfjordur: "Ólafsfjörður",
  sudavik: "Súðavík",
  flateyri: "Flateyri",
  neskaupstadur: "Neskaupstaður",
  eskifjordur: "Eskifjörður",
  reydarfjordur: "Reyðarfjörður",
  hofn: "Höfn",
  vik: "Vík",
  hella: "Hella",
  eyrarbakki: "Eyrarbakki",
  grindavik: "Grindavík",
  sandgerdi: "Sandgerði",
  saudarkrokur: "Sauðárkrókur",
  patreksfjordur: "Patreksfjörður",
  myvatn: "Mývatn",
  kopavogur: "Kópavogur",
  kopavogi: "Kópavogur",
  hafnarfjordur: "Hafnarfjörður",
  hafnarfirdi: "Hafnarfjörður",
  gardabaer: "Garðabær",
  mosfellsbaer: "Mosfellsbær",
  akureyri: "Akureyri",
  selfoss: "Selfoss",
  reykjanesbaer: "Reykjanesbær",
  keflavik: "Keflavík",
  isafjordur: "Ísafjörður",
  egilsstadir: "Egilsstaðir",
  husavik: "Húsavík",
  borgarnes: "Borgarnes",
  akranes: "Akranes",
  vestmannaeyjar: "Vestmannaeyjar",
  seydisfjordur: "Seyðisfjörður",
  iceland: "",
  island: "",
  "allt landid": "",
  "um allt land": "",
  online: "",
  "a netinu": "",
  netinu: "",
  streymi: "",
  "ymsir stadir": "",
  "various venues": "",
  "various locations": "",
  tba: "",
};

const STREET_RE = /^[a-z]+(gata|gotu|vegur|vegi|straeti|braut|braut|stigur|stig|tun|tuni|lind|smari|hlid|holt|teigur|teig|bakki|bakka|skeifan|skeifunni|torg|nes|ras|sund|myri|hagi|haga|hraun|hrauni|hvarf|vellir|gardur|gardi|stigur|hlidar|land|landi|bru|bryggja)\s+\d+[a-z]?\b/;

/** True for coordinates that are plausibly in Iceland (sources send 0,0 for "unknown"). */
export function inIceland(lat: number | null | undefined, lng: number | null | undefined): boolean {
  return lat != null && lng != null && lat >= 63 && lat <= 67.2 && lng >= -25 && lng <= -13;
}

export type VenueClass = { kind: "venue" } | { kind: "placeholder"; address: string | null; city: string | null };

/**
 * A bare town ("Reykjavík") or a bare street address ("Lauganesvegur 80, apt 201") is not a
 * venue. Those become an "Óþekktur staður" placeholder that carries the address or town.
 */
export function classifyVenue(v: { name: string; city?: string | null; address?: string | null }): VenueClass {
  const raw = v.name.trim();
  const folded = normalize(raw);
  if (folded in PLACES) return { kind: "placeholder", address: null, city: PLACES[folded] || v.city || null };
  // The source put the town in the venue field ("Bolungarvík" with city "Bolungarvík").
  if (v.city && folded === normalize(v.city)) return { kind: "placeholder", address: null, city: v.city };
  const parts = raw.split(",").map((s) => s.trim()).filter(Boolean);
  const first = normalize(parts[0] ?? "");
  if (STREET_RE.test(first) || /\b(apt|ibud|haed)\b/.test(folded)) {
    const tail = parts.slice(1).find((p) => normalize(p) in PLACES);
    const city = (tail ? PLACES[normalize(tail)] : null) || v.city || null;
    const address = parts.filter((p) => p !== tail).join(", ");
    return { kind: "placeholder", address, city };
  }
  return { kind: "venue" };
}

export const PLACEHOLDER_NAME = "Óþekktur staður";

/** Finds or creates the placeholder for this address/town. Never flagged for review. */
export async function ensurePlaceholder(db: Database, c: { address: string | null; city: string | null }): Promise<string> {
  const slug = `othekktur-stadur-${slugify([c.address, c.city].filter(Boolean).join(" ")) || "ovist"}`.slice(0, 90);
  const [row] = await db
    .insert(venues)
    .values({ name: PLACEHOLDER_NAME, slug, address: c.address, city: c.city, isPlaceholder: true, needsReview: false })
    .onConflictDoUpdate({ target: venues.slug, set: { isPlaceholder: true } })
    .returning({ id: venues.id });
  return row!.id;
}

// ---------------------------------------------------------------------------
// Matching

/** sources.source_name for "this name means that venue" rows written when venues are merged. */
export const VENUE_ALIAS_SOURCE = "venue-alias";

/**
 * Fuzzy matcher over the existing venues table, loaded once per run and extended as venues
 * are created. Exact key, then coordinates, then name similarity. Placeholders are never matched.
 */
export class VenueMatcher {
  private rows: VenueRow[];
  private byKey = new Map<string, VenueRow>();

  constructor(rows: VenueRow[]) {
    this.rows = [];
    for (const r of rows) this.add(r);
  }

  private index(r: VenueRow) {
    const k = venueKey(r.name);
    if (k && !this.byKey.has(k)) this.byKey.set(k, r);
    const slugKey = normalize(r.slug.replace(/-/g, " "));
    if (slugKey && !this.byKey.has(slugKey)) this.byKey.set(slugKey, r);
  }

  add(r: VenueRow) {
    if (r.name === PLACEHOLDER_NAME) return;
    this.rows.push(r);
    this.index(r);
  }

  /** A learned alias: any venue whose key equals `key` is `row`. */
  alias(key: string, row: VenueRow) {
    this.byKey.set(key, row);
  }

  remove(id: string) {
    this.rows = this.rows.filter((r) => r.id !== id);
    for (const [k, r] of this.byKey) if (r.id === id) this.byKey.delete(k);
  }

  match(v: { name: string; city?: string | null; lat?: number | null; lng?: number | null }, exclude?: string): { row: VenueRow; how: string } | null {
    const key = venueKey(v.name);
    if (!key) return null;
    const exact = this.byKey.get(key);
    if (exact && exact.id !== exclude) return { row: exact, how: "name" };

    if (inIceland(v.lat, v.lng)) {
      let best: { row: VenueRow; d: number } | null = null;
      for (const r of this.rows) {
        if (!inIceland(r.lat, r.lng) || r.id === exclude) continue;
        const d = distanceMeters(v.lat!, v.lng!, r.lat!, r.lng!);
        if (d <= 150 && (!best || d < best.d)) best = { row: r, d };
      }
      // Nearby and a similar name. Distance alone never decides: downtown buildings are 10 m apart.
      if (best && dice(key, venueKey(best.row.name)) >= 0.4) return { row: best.row, how: `within ${Math.round(best.d)} m` };
    }

    let bestSim: { row: VenueRow; s: number } | null = null;
    for (const r of this.rows) {
      if (r.id === exclude) continue;
      const s = dice(key, venueKey(r.name));
      if (s >= 0.88 && (!bestSim || s > bestSim.s)) bestSim = { row: r, s };
    }
    if (bestSim) {
      const sameCity = !v.city || !bestSim.row.city || normalize(v.city) === normalize(bestSim.row.city);
      if (sameCity) return { row: bestSim.row, how: `similar (${bestSim.s.toFixed(2)})` };
    }
    return null;
  }

  /** The closest name among known venues by the distinctive part of the name, for deciding whether a new venue needs a human. */
  nearest(name: string, exclude?: string): { row: VenueRow; s: number } | null {
    const key = distinctKey(name);
    let best: { row: VenueRow; s: number } | null = null;
    for (const r of this.rows) {
      if (r.id === exclude) continue;
      const other = distinctKey(r.name);
      const s = key && other ? dice(key, other) : 0;
      if (!best || s > best.s) best = { row: r, s };
    }
    return best;
  }
}

export async function loadVenueMatcher(db: Database = getDb(), opts: { approvedOnly?: boolean } = {}): Promise<VenueMatcher> {
  const q = db.select({ id: venues.id, name: venues.name, slug: venues.slug, city: venues.city, lat: venues.lat, lng: venues.lng }).from(venues);
  const rows = opts.approvedOnly ? await q.where(eq(venues.needsReview, false)) : await q;
  const matcher = new VenueMatcher(rows);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const aliases = await db
    .select({ key: sources.externalId, venueId: sources.venueId })
    .from(sources)
    .where(and(eq(sources.sourceName, VENUE_ALIAS_SOURCE), eq(sources.kind, "venue")));
  for (const a of aliases) {
    const row = a.venueId ? byId.get(a.venueId) : undefined;
    if (row) matcher.alias(a.key, row);
  }
  return matcher;
}
