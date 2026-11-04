/**
 * Curated category taxonomy. Reference data, not events: synced by `syncTaxonomy()`
 * (seed calls it). Sources only ever reference categories by slug.
 */
const img = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=70`;

export const CATEGORY_TAXONOMY = [
  {
    slug: "tonlist",
    name: "Tónlist",
    description: "Tónleikar af öllum stærðum, frá klassík og djassi til popps og rokks.",
    imageUrl: img("1470229722913-7c0e2dbbafd3"),
  },
  {
    slug: "uppistand",
    name: "Uppistand",
    description: "Grín, spuni og opnir hljóðnemar.",
    imageUrl: img("1527224857830-43a7acc85260"),
  },
  {
    slug: "leikhus",
    name: "Leikhús",
    description: "Leiksýningar, söngleikir og dans á sviði.",
    imageUrl: img("1503095396549-807759245b35"),
  },
  {
    slug: "ithrottir",
    name: "Íþróttir",
    description: "Leikir, hlaup og mót um allt land.",
    imageUrl: img("1546519638-68e109498ffc"),
  },
  {
    slug: "fjolskyldan",
    name: "Fyrir börn",
    description: "Viðburðir sem henta börnum og allri fjölskyldunni.",
    imageUrl: img("1503454537195-1dcabb73ffb9"),
  },
  {
    slug: "syningar",
    name: "Sýningar",
    description: "Myndlist, söfn og sýningaropnanir.",
    imageUrl: img("1554907984-15263bfd63bd"),
  },
  {
    slug: "kvikmyndir",
    name: "Bíó",
    description: "Kvikmyndasýningar í bíóhúsum, kvikmyndahátíðir og sérsýningar.",
    imageUrl: null,
  },
  {
    slug: "namskeid",
    name: "Námskeið",
    description: "Námskeið, fyrirlestrar og vinnustofur.",
    imageUrl: img("1524178232363-1fb2b075b655"),
  },
  {
    slug: "matur-og-drykkur",
    name: "Matur og drykkur",
    description: "Smakkanir, matarkvöld og markaðir.",
    imageUrl: img("1414235077428-338989a2e8c0"),
  },
  {
    slug: "naeturlif",
    name: "Næturlíf",
    description: "Klúbbakvöld, plötusnúðar og barir.",
    imageUrl: img("1566737236500-c8ac43014a67"),
  },
  {
    slug: "hatidir",
    name: "Hátíðir",
    description: "Tónlistarhátíðir, bæjarhátíðir og stærri viðburðir.",
    imageUrl: img("1517457373958-b7bdd4587205"),
  },
  {
    slug: "truarlegt",
    name: "Trúarlegt",
    description: "Messur, helgistundir og annað kirkjustarf. Tónleikar í kirkjum eru undir Tónlist.",
    imageUrl: null,
  },
] as const;

export type CategorySlug = (typeof CATEGORY_TAXONOMY)[number]["slug"];
