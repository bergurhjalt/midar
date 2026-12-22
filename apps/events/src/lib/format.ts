import { t, type Lang } from "./i18n";

export { plural } from "./i18n";

const isk = new Intl.NumberFormat("is-IS", { maximumFractionDigits: 0 });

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
  hasar: "Thriller",
  hasarmynd: "Thriller",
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
    ? clean.flatMap((genre) => {
        const mapped = GENRE_EN[genre.toLocaleLowerCase("is")];
        if (mapped) return [mapped];
        return /[ðþæöáéíóúý]/i.test(genre) ? [] : [genre];
      })
    : clean;
  if (words.length === 0) return "";
  if (lang === "en" && words.every(isTitleCase)) return words.join(", ");
  const text = words.map((genre) => genre.toLocaleLowerCase(locale)).join(", ");
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

export function formatKr(n: number, lang: Lang = "is"): string {
  return t(lang).kr(isk.format(n));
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
