import { CATEGORY_TAXONOMY, type CategorySlug } from "@midar/db";
import { normalize } from "./text";

/**
 * Maps whatever a source calls a category (tags, genres, post types, title words) onto the
 * curated taxonomy. Rules are keyword prefixes matched against the ASCII-folded label, so
 * "Jólatónleikar", "tonleikar" and "Tónleikar" all hit "tonl".
 */
const RULES: [CategorySlug, string[]][] = [
  ["fjolskyldan", ["barn", "born", "fjolskyld", "children", "child", "kids", "family", "krakka", "krilastund", "sogustund", "foreldramorg", "ungling", "teen", "fjolskylduskemmtun"]],
  ["uppistand", ["uppistand", "standup", "stand up", "stand-up", "grin", "gaman", "comedy", "improv", "spuni"]],
  ["ithrottir", ["ithrott", "sport", "hlaup", "football", "fotbolt", "korfubolt", "handbolt", "golf", "sund", "skid", "run", "marathon", "marathon", "mot "]],
  ["naeturlif", ["klubb", "club", "dj ", "dj-", "plotusnud", "naeturlif", "nightlife", "parti", "party", "ball", "dansleik", "danskvold", "karaoke", "pub", "bar "]],
  ["matur-og-drykkur", ["matur", "matar", "food", "drykk", "vin", "wine", "bjor", "beer", "smokkun", "tasting", "markad", "market", "brunch", "kaffi", "coffee"]],
  ["hatidir", ["hatid", "festival", "jol", "christmas", "menningarnott", "safnanott", "vetrarhatid", "airwaves", "17 juni", "thjodhatid"]],
  ["namskeid", ["namskeid", "fyrirlest", "fraedsl", "lecture", "workshop", "smidj", "malthing", "radstefn", "course", "talk", "leidsogn", "guided", "education", "kennsl", "class", "seminar", "samtal", "bokmennt", "literature", "upplest", "reading", "forum"]],
  ["syningar", ["syning", "myndlist", "listasafn", "art", "exhibition", "gallery", "galleri", "honnun", "design", "ljosmynd", "photo", "opnun", "opening", "safn", "museum", "skulptur"]],
  ["leikhus", ["leikhus", "leiksyning", "songleik", "musical", "dans", "dance", "ballet", "svidslist", "theatre", "theater", "performance", "leikrit", "opera", "sirkus", "circus", "revia", "kabarett", "cabaret"]],
  ["tonlist", ["tonleik", "tonlist", "music", "concert", "kor", "choir", "jazz", "djass", "rokk", "rock", "popp", "pop", "klassik", "classical", "sinfon", "symphony", "raftonlist", "electronic", "hip hop", "hiphop", "rapp", "rap", "song", "gig", "live", "blus", "blues", "folk", "metal", "punk", "indie", "orgel", "organ", "piano", "pian", "strengja", "kammer", "chamber", "heidurstonleikar", "utgafutonleikar", "album", "band"]],
];

const VALID = new Set<string>(CATEGORY_TAXONOMY.map((c) => c.slug));
const NAMES = new Map<string, string>(CATEGORY_TAXONOMY.map((c) => [c.slug, c.name]));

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
    for (const [slug, needles] of RULES) {
      // Word-start match for short needles; anywhere for long ones ("jolatonleikar" contains "tonleik").
      // A label may hit several rules ("Jólatónleikar" is both hatidir and tonlist); rule order sets priority.
      if (needles.some((n) => label.includes(` ${n}`) || (n.length >= 5 && label.includes(n)))) {
        if (!out.includes(slug)) out.push(slug);
      }
    }
  }
  return out.slice(0, max).map((slug) => ({ slug, name: NAMES.get(slug) ?? slug }));
}
