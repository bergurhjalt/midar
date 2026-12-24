import { t, type Lang } from "./i18n";
import { formatDate, formatDateHeading } from "./time";

export { plural } from "./i18n";
export { plainDashes } from "./plain-dashes";

/** Króna amounts: "14.999" in Icelandic, "14,999" in English. */
const NUMBER_LOCALE: Record<Lang, string> = {
  is: "is-IS",
  en: "en-GB",
  de: "de-DE",
  fr: "fr-FR",
  es: "es-ES",
  it: "it-IT",
  pl: "pl-PL",
  zh: "zh-Hans",
  ja: "ja-JP",
};

const ISK = Object.fromEntries(Object.entries(NUMBER_LOCALE).map(([lang, locale]) => [lang, new Intl.NumberFormat(locale, { maximumFractionDigits: 0 })])) as Record<Lang, Intl.NumberFormat>;

/** A genre word is title case when every word starts with a capital, as the source wrote it. */
function isTitleCase(value: string): boolean {
  const words = value.split(/\s+/).filter(Boolean);
  return words.length > 0 && words.every((word) => /^\p{Lu}/u.test(word));
}

/**
 * Icelandic genre lists are sentence case: "Hasar, vísindaskáldskapur".
 * English keeps title case only when the source wrote every genre that way.
 */
const GENRE_EN: Record<string, string> = {
  hasar: "Action",
  hasarmynd: "Action",
  fantasía: "Fantasy",
  ævisaga: "Biography",
  ráðgáta: "Mystery",
  ópera: "Opera",
  gullmolar: "Classics",
  bíótónar: "Music",
  // English genres a source already sends.
  action: "Action",
  adventure: "Adventure",
  animation: "Animation",
  comedy: "Comedy",
  crime: "Crime",
  documentary: "Documentary",
  family: "Family",
  horror: "Horror",
  mystery: "Mystery",
  romance: "Romance",
  thriller: "Thriller",
  "science fiction": "Science Fiction",
  spenna: "Thriller",
  spennumynd: "Thriller",
  vísindaskáldskapur: "Science Fiction",
  gaman: "Comedy",
  grín: "Comedy",
  drama: "Drama",
  fjölskylda: "Family",
  fjölskyldumynd: "Family",
  ævintýri: "Adventure",
  ævintýramynd: "Adventure",
  rómantík: "Romance",
  hrollvekja: "Horror",
  skelfing: "Horror",
  hryllingur: "Horror",
  söngleikur: "Musical",
  heimildarmynd: "Documentary",
  teiknimynd: "Animation",
  glæpur: "Crime",
  glæpamynd: "Crime",
  stríð: "War",
  vestran: "Western",
  æviágrip: "Biography",
  saga: "History",
  söguleg: "History",
  íþróttir: "Sport",
  tónlist: "Music",
  fantasy: "Fantasy",
};

export function formatGenreList(genres: string[], lang: Lang = "is"): string {
  const clean = genres.map((genre) => genre.trim()).filter(Boolean);
  if (clean.length === 0) return "";
  const locale = lang === "en" ? "en-GB" : "is";
  const words = lang === "en"
    ? [...new Set(clean.flatMap((genre) => {
        const mapped = GENRE_EN[genre.toLocaleLowerCase("is")];
        if (mapped) return [mapped];
        // Only a genre we can name in English; an Icelandic word or a series name ("Skvísubíó") is left out.
        return [];
      }))]
    : clean;
  if (words.length === 0) return "";
  if (lang === "en" && words.every(isTitleCase)) return words.join(", ");
  const text = words.map((genre) => genre.toLocaleLowerCase(locale)).join(", ");
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

/** An ISO day in the locale's numeric order. Never month-first. Anything else is returned as is. */
export function formatNumericDate(iso: string, lang: Lang = "is"): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return iso;
  const [, year, month, day] = m;
  if (lang === "zh" || lang === "ja") return `${year}/${month}/${day}`;
  if (lang === "fr" || lang === "es" || lang === "it" || lang === "en") return `${day}/${month}/${year}`;
  return `${day}.${month}.${year}`;
}

export function formatKr(n: number, lang: Lang = "is"): string {
  return t(lang).kr(ISK[lang].format(n));
}

/** A price we can show. Zero and negative values are treated as missing, never as a free ticket. */
function knownPrice(n: number | null | undefined): number | null {
  return typeof n === "number" && n > 0 ? n : null;
}

/**
 * "4.900 kr." or "Frá 4.900 kr." (and the English equivalents).
 * Null when the source did not state a positive price. A stored 0 is hidden, not shown as "Frá 0 kr.".
 */
export function formatPrice(min: number | null | undefined, max: number | null | undefined, _isFree = false, lang: Lang = "is"): string | null {
  const lo = knownPrice(min) ?? knownPrice(max);
  const hi = knownPrice(max) ?? knownPrice(min);
  if (lo == null || hi == null) return null;
  return lo === hi ? formatKr(lo, lang) : t(lang).priceFrom(formatKr(lo, lang));
}

/**
 * A date range our code writes: "5. til 7. nóvember" / "5 to 7 November", and across months
 * "30. okt. til 2. nóv." / "30 Oct to 2 Nov". Never a dash. Days are Icelandic (UTC) days.
 */
export function formatDateRange(from: Date, to: Date, lang: Lang = "is"): string {
  if (from.toISOString().slice(0, 10) === to.toISOString().slice(0, 10)) return formatDate(from, lang);
  const word = ({ is: "til", en: "to", de: "bis", fr: "au", es: "a", it: "al", pl: "do", zh: "至", ja: "から" } as Record<Lang, string>)[lang];
  if (from.getUTCFullYear() === to.getUTCFullYear() && from.getUTCMonth() === to.getUTCMonth()) {
    const day = from.getUTCDate();
    return `${lang === "en" ? day : `${day}.`} ${word} ${formatDate(to, lang)}`;
  }
  return `${formatDateHeading(from, lang)} ${word} ${formatDateHeading(to, lang)}`;
}

/**
 * Film ratings as the cinemas publish them ("Leyfð", "Bönnuð innan 12 ára"), in English on
 * English pages. A rating we cannot read is kept as published.
 */
export function formatAgeRating(rating: string | null | undefined, lang: Lang = "is"): string | null {
  const value = rating?.trim();
  if (!value) return null;
  if (lang === "is") return value;
  if (/^leyfð/i.test(value)) return "All ages";
  if (/^óákveðið/i.test(value)) return "Not yet rated";
  const age = /^bönnuð innan (\d+)/i.exec(value)?.[1];
  return age ? `Not suitable under ${age}` : value;
}

/** Ticket sellers we link to, by host, named as they name themselves. Other hosts show the bare host. */
const SELLERS: [string, string][] = [
  ["tix.is", "Tix"],
  ["sambio.is", "Sambíóin"],
  ["laugarasbio.is", "Laugarásbíó"],
  ["bioparadis.is", "Bíó Paradís"],
  ["graenihatturinn.is", "Græni hatturinn"],
];

/** A finished score, with no dash: "3 : 8". */
export function formatScore(home: number, away: number): string {
  return `${home} : ${away}`;
}

/** Spoken score: "Fjölnir 3, Valur 8". */
export function scoreLabel(homeName: string, home: number, awayName: string, away: number): string {
  return `${homeName} ${home}, ${awayName} ${away}`;
}

export function sellerName(url: string): string | null {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return SELLERS.find(([h]) => host === h || host.endsWith(`.${h}`))?.[1] ?? host;
  } catch {
    return null;
  }
}
