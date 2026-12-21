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
export function formatGenreList(genres: string[], lang: Lang = "is"): string {
  const clean = genres.map((genre) => genre.trim()).filter(Boolean);
  if (clean.length === 0) return "";
  const locale = lang === "en" ? "en-GB" : "is";
  if (lang === "en" && clean.every(isTitleCase)) return clean.join(", ");
  const text = clean.map((genre) => genre.toLocaleLowerCase(locale)).join(", ");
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
