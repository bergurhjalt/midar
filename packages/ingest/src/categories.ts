import { CATEGORY_TAXONOMY, type CategorySlug } from "@midar/db";
import { normalize } from "./text";

/**
 * Maps whatever a source calls a category (tags, genres, post types, title words) onto the
 * curated taxonomy. Rules are keyword prefixes matched against the ASCII-folded label:
 * short needles must start a word, needles of five or more letters may appear anywhere
 * ("jolatonleikar" contains "tonleik"). A label may hit several rules; rule order is priority.
 */
const RULES: [CategorySlug, string[]][] = [
  // Church services. First, so a "fjölskyldumessa" or "jólamessa" is Trúarlegt before Fyrir börn or Hátíðir.
  // Concerts in churches are not services: their titles hit Tónlist and nothing here.
  // "messa " with the space so English "message" does not match.
  [
    "truarlegt",
    ["messa ", "messu", "messur", "gudsthjonust", "helgistund", "baenastund", "kyrrdarstund", "bibliu", "biblia", "sunnudagaskol", "aftansong", "taize", "altarisgang", "predik", "worship", "church service", "sunday school", "mass ", "vesper", "lofgjord", "samkirkjuleg", "ecumenical", "prayer", "evening church", "kvoldkirkj"],
  ],
  [
    "fjolskyldan",
    ["barn", "born", "fjolskyld", "children", "child", "kids", "family", "families", "krakka", "krilastund", "sogustund", "foreldramorg", "ungling", "teen", "toddler", "storytime", "story time", "storytelling", "playgroup", "leikskol", "ungbarn", "baby", "babies", "hyggestund", "lesid fyrir hunda", "13 16 ara", "anime"],
  ],
  ["uppistand", ["uppistand", "standup", "stand up", "grin", "comedy", "comedian", "improv", "spuni", "aramotaskop"]],
  ["ithrottir", ["ithrott", "sport", "hlaup", "football", "fotbolt", "korfubolt", "handbolt", "golf", "skidi", "running", "marathon", "gonguferd", "hike", "hiking", "tokum skrefid", "jog"]],
  ["naeturlif", ["klubbakvold", "nightclub", "club night", "dj ", "dj-", "plotusnud", "naeturlif", "nightlife", "partiid", "party", "ball ", "balli", "dansleik", "danskvold", "karaoke", "pub quiz", "barsvar"]],
  ["matur-og-drykkur", ["matur", "matar", "food", "drykk", "vinsmokk", "wine", "bjor", "beer", "smokkun", "tasting", "markad", "market", "brunch", "jolaglogg", "glogg"]],
  ["hatidir", ["hatid", "festival", "jol", "christmas", "advent", "adventu", "menningarnott", "safnanott", "vetrarhatid", "airwaves", "ia off", "17 juni", "thjodhatid", "dagar i", "cinema days", "kvikmyndadagar", "baejarhatid", "town festival", "rokkurdagar"]],
  [
    "namskeid",
    [
      "namskeid", "fyrirlest", "fraedsl", "lecture", "workshop", "smidj", "malthing", "radstefn", "course", "talk", "leidsogn", "guided", "tour", "education", "kennsl", "class", "seminar", "samtal", "bokmennt", "literature", "upplest", "reading", "forum",
      "hannyrd", "handverk", "handicraft", "handavinn", "broderi", "prjon", "knit", "yarn", "wool", "sewing", "saum", "garn", "lopi", "repair", "vidgerd", "makerspace", "fab lab",
      "bokaklubb", "book club", "bokaspjall", "book chat", "leshring", "leslyndi", "spjall", "chat", "tala og spila", "spilum", "puzzle", "pusl", "taekniadstod", "tech help", "icelandic practice", "language", "tungumal", "malvernd", "samvera", "community", "networking",
      "heilsulaesi", "fullveldi", "sogufelag", "konunglegur", "myndlaesi", "teikning", "drawing", "skrift", "ritlist", "writing", "utgafu", "launch", "baekur", "baekurnar", "how to become",
    ],
  ],
  // Film screenings. Before Sýningar, which also keeps its film words, so a screening gets both.
  ["kvikmyndir", ["kvikmynd", "film screening", "screening", "cinema", "biosyning", "bioparadis", "movie night", "biokvold"]],
  ["syningar", ["syning","myndlist", "listasafn", "art", "exhibition", "exhibit", "gallery", "galleri", "honnun", "design", "ljosmynd", "photo", "opnun", "opening", "safn", "museum", "skulptur", "sculpture", "installation", "showroom", "screening", "kvikmynd", "film", "cinema", "video premiere"]],
  [
    "leikhus",
    ["leikhus", "leiksyning", "songleik", "musical", "dans", "dance", "ballet", "svidslist", "theatre", "theater", "performance", "leikrit", "opera", "sirkus", "circus", "revia", "kabarett", "cabaret", "pointe"],
  ],
  [
    "tonlist",
    [
      "tonleik", "tonlist", "music", "concert", "kor", "choir", "jazz", "djass", "rokk", "rock", "popp", "pop", "klassik", "classical", "sinfon", "symphony", "raftonlist", "electronic", "hip hop", "hiphop", "rapp", "rap", "song", "sing", "gig", "live", "blus", "blues", "folk", "metal", "punk", "indie", "orgel", "organ", "pian", "strengja", "strengi", "kammer", "chamber", "heidurstonleikar", "utgafutonleikar", "album", "band", "hljomsveit", "hadegistonar", "tonar", "ensemble", "orchestra", "conducts", "trio", "kvartett", "quartet",
    ],
  ],
];

/**
 * What kind of place a venue is, from its name. Used only when nothing else matched,
 * because a library hosts story time, craft clubs and talks alike.
 */
const VENUE_RULES: [CategorySlug, string[]][] = [
  ["kvikmyndir", ["bio paradis", "sambio", "smarabio", "laugarasbio", "borgarbio", "bioparadis"]],
  ["namskeid", ["bokasafn", "lindasafn", "grofin", "gerduberg", "library", "bibliotek", "amtsbokasafn", "haskol", "university", "fraedasetur", "skjalasafn", "fab lab", "makerspace"]],
  ["syningar", ["listasafn", "safn", "museum", "gallery", "galleri", "kjarvalsstadir", "hafnarhus", "hafnarborg", "asmundars", "gerdarsafn", "i8", "thula", "herma", "stett", "arctic space", "showroom", "honnunarsafn", "ljosmyndasafn", "minjasafn", "listamidstod"]],
  ["leikhus", ["leikhus", "tjarnarbio", "borgarleikhus", "thjodleikhus", "frumleikhus", "leikfelag", "dansverkstaed", "samkomuhus"]],
  ["tonlist", ["salurinn", "harpa", "hof", "graeni hatturinn", "mengi", "hannesarholt", "gaukurinn", "lucky records", "12 tonar", "austurbaejarbio", "idno", "gamla bio", "haskolabio", "space odyssey", "fischersund", "hljomaholl", "baejarbio", "langholtskirkja", "tonabio", "tonlistar", "kex", "dillon", "bird", "lemmy"]],
  ["truarlegt", ["kirkja", "kirkju", "church", "kapella", "chapel", "safnadarheimil"]],
];

const VALID = new Set<string>(CATEGORY_TAXONOMY.map((c) => c.slug));
const NAMES = new Map<string, string>(CATEGORY_TAXONOMY.map((c) => [c.slug, c.name]));

/** Words removed from the label before one rule is tested: Þorláksmessa is a day, not a mass. */
const IGNORE: Partial<Record<CategorySlug, RegExp>> = { truarlegt: /thorlaksmessw*/g };

function hits(label: string, rules: [CategorySlug, string[]][], out: CategorySlug[]) {
  for (const [slug, needles] of rules) {
    const l = IGNORE[slug] ? label.replace(IGNORE[slug], " ") : label;
    if (needles.some((n) => l.includes(` ${n}`) || (n.length >= 5 && l.includes(n)))) {
      if (!out.includes(slug)) out.push(slug);
    }
  }
}

/** Returns up to `max` taxonomy categories for the given labels, best (first rule hit) first. */
export function mapCategories(labels: Array<string | undefined | null>, max = 3): { slug: CategorySlug; name: string }[] {
  const out: CategorySlug[] = [];
  for (const raw of labels) {
    if (!raw) continue;
    const label = ` ${normalize(raw)} `;
    if (VALID.has(label.trim())) {
      if (!out.includes(label.trim() as CategorySlug)) out.push(label.trim() as CategorySlug);
      continue;
    }
    hits(label, RULES, out);
  }
  return toResult(out, max);
}

/** Category from the kind of venue alone ("Bókasafn Kópavogs" → námskeið, "Kjarvalsstaðir" → sýningar). */
export function venueCategories(venueName: string | undefined | null): { slug: CategorySlug; name: string }[] {
  if (!venueName) return [];
  const out: CategorySlug[] = [];
  hits(` ${normalize(venueName)} `, VENUE_RULES, out);
  return toResult(out, 1);
}

/**
 * Fallback chain used by the runner and the backfill: what the adapter mapped, else the title,
 * else the kind of venue, else the first 400 characters of the description.
 */
export function categorize(input: { categories?: { slug: string }[]; title: string; venueName?: string | null; description?: string | null }): { slug: string; name?: string }[] {
  if (input.categories?.length) return input.categories;
  const byTitle = mapCategories([input.title]);
  if (byTitle.length) return byTitle;
  const byVenue = venueCategories(input.venueName);
  if (byVenue.length) return byVenue;
  return mapCategories([input.description?.slice(0, 400)], 2);
}

function toResult(slugs: CategorySlug[], max: number) {
  return slugs.slice(0, max).map((slug) => ({ slug, name: NAMES.get(slug) ?? slug }));
}
