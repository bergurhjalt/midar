import { normalize } from "./text";

/**
 * A small Icelandic → English glossary of words that show up in event titles, used only to check
 * that an Icelandic and an English listing at the same place and time are about the same thing
 * ("Mjúkt net" / "Soft Networks", "Opinn tími á Verkstæðinu" / "Makerspace Open Walk-In Hour").
 * Keys and values are stems in normalize() form (lowercase ASCII; þ→th, ð→d, æ→ae, ö→o): a title
 * token matches a stem when it starts with it. Extend it when the review queue shows a real pair
 * that was missed.
 */
const GLOSSARY: Record<string, string[]> = {
  mjuk: ["soft"],
  net: ["network"],
  opin: ["open"],
  tim: ["hour", "time"],
  verkstaed: ["makerspace", "workshop", "maker"],
  smidj: ["workshop"],
  vinnustof: ["workshop", "studio"],
  sogustund: ["story", "storytelling", "storytime"],
  saga: ["story", "history"],
  sogu: ["story", "history"],
  natt: ["pyjama", "pajama", "night"],
  pusl: ["puzzle", "jigsaw"],
  hitting: ["meetup", "meet"],
  spil: ["play", "game", "board"],
  spjall: ["chat", "talk"],
  islensk: ["icelandic"],
  aef: ["practice", "practise"],
  teikn: ["drawn", "drawing", "draw"],
  kon: ["women", "woman"],
  arkitekt: ["architecture", "architect"],
  brautryd: ["pioneer"],
  jol: ["christmas", "xmas", "yule"],
  dagatal: ["calendar", "advent"],
  adventu: ["advent"],
  anda: ["spirit"],
  leidsogn: ["tour", "guided", "guide"],
  syningarstjor: ["curator"],
  nemend: ["student"],
  tonleik: ["concert", "gig"],
  tonlist: ["music"],
  listahaskol: ["university", "academy"],
  heim: ["world", "home"],
  hofn: ["harbour", "harbor", "port"],
  lopi: ["wool"],
  ord: ["word"],
  listastund: ["art", "gathering"],
  list: ["art"],
  myndlist: ["art", "visual"],
  barn: ["kid", "child", "children", "toddler"],
  born: ["kid", "child", "children"],
  fjolskyld: ["family"],
  fyrirlest: ["lecture", "talk"],
  erindi: ["talk", "lecture"],
  malthing: ["symposium", "seminar", "conference"],
  radstefn: ["conference"],
  hatid: ["festival"],
  dans: ["dance"],
  leikhus: ["theatre", "theater"],
  leiksyning: ["play", "performance"],
  kvikmynd: ["film", "movie", "cinema"],
  syning: ["exhibition", "show", "screening"],
  opnun: ["opening"],
  listamann: ["artist"],
  ljod: ["poetry", "poem"],
  bok: ["book"],
  bokmennt: ["literature"],
  upplest: ["reading"],
  kor: ["choir"],
  song: ["sing", "song", "singing"],
  syng: ["sing", "singing"],
  spaensk: ["spanish"],
  polsk: ["polish"],
  ukrain: ["ukrainian"],
  milli: ["between"],
  bna: ["usa", "us", "america"],
  esb: ["eu", "europe"],
  kaffi: ["coffee", "cafe"],
  mat: ["food"],
  prjon: ["knit"],
  handverk: ["craft", "handicraft"],
  ljosmynd: ["photo", "photograph"],
  hljomsveit: ["band", "orchestra"],
  sinfon: ["symphony"],
  orgel: ["organ"],
  hadegi: ["lunch", "noon"],
  kvold: ["evening", "night"],
  morgun: ["morning"],
  vikuleg: ["weekly"],
  samfelag: ["community"],
  allra: ["all"],
  alla: ["all"],
};

const EN_STOP = new Set(["the", "and", "of", "for", "in", "a", "an", "to", "at", "on", "with", "by", "from", "new", "free", "copy", "is", "are", "you", "your", "our"]);
const IS_STOP = new Set(["og", "i", "a", "um", "vid", "fra", "til", "af", "hja", "med", "fyrir", "sem", "er", "the"]);

const tokens = (s: string, stop: Set<string>) => normalize(s).split(" ").filter((t) => t.length >= 2 && !stop.has(t));

/**
 * Share (0..1) of the English title's content words that the Icelandic title accounts for, either
 * as the same word (names, "jazz", "Get Together") or through the glossary.
 */
export function translationScore(isTitle: string, enTitle: string): number {
  const en = tokens(enTitle, EN_STOP);
  if (en.length === 0) return 0;
  const is = tokens(isTitle, IS_STOP);
  const isSet = new Set(is);
  const glossed = new Set<string>();
  for (const t of is) for (const [stem, words] of Object.entries(GLOSSARY)) if (t.startsWith(stem)) for (const w of words) glossed.add(w);
  const matched = en.filter((t) => (t.length >= 3 && isSet.has(t)) || [...glossed].some((w) => t.startsWith(w))).length;
  return matched / en.length;
}
