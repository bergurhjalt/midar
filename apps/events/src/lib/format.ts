import { t, type Lang } from "./i18n";

export { plural } from "./i18n";

const isk = new Intl.NumberFormat("is-IS", { maximumFractionDigits: 0 });

export function formatKr(n: number, lang: Lang = "is"): string {
  return t(lang).kr(isk.format(n));
}

/** "Ókeypis", "4.900 kr.", "Frá 4.900 kr." (or the English equivalents), or null when unknown. */
export function formatPrice(min: number | null | undefined, max: number | null | undefined, isFree = false, lang: Lang = "is"): string | null {
  if (isFree || (min === 0 && (max ?? 0) === 0)) return t(lang).free;
  if (min == null && max == null) return null;
  const lo = min ?? max!;
  const hi = max ?? min!;
  return lo === hi ? formatKr(lo, lang) : t(lang).priceFrom(formatKr(lo, lang));
}
