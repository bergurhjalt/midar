import { getAdapter } from "@midar/ingest";
import { formatPrice } from "./format";
import { t, type Lang } from "./i18n";
import { formatLongDay, formatTime, timeTbc } from "./time";
import { forLang } from "./say";

/** When a source says there is no admission charge. We say whose word it is, and never "free". */
export const NO_ADMISSION = {
  is: "Enginn aðgangseyrir (skv. skipuleggjanda)",
  en: "No admission charge (per organiser)",
  de: "Kein Eintritt (laut Veranstalter)",
  fr: "Pas de droit d'entrée (selon l'organisateur)",
  es: "Sin cargo de entrada (según el organizador)",
  it: "Nessun costo d'ingresso (secondo l'organizzatore)",
  pl: "Bez opłaty za wstęp (według organizatora)",
  zh: "无需门票（据主办方）",
  ja: "入場料なし（主催者による）",
};

const MORE_DATES: Record<Lang, { one: string; other: string }> = {
  is: { one: " og {n} fleiri dagsetning", other: " og {n} fleiri dagsetningar" },
  en: { one: " and {n} more date", other: " and {n} more dates" },
  de: { one: " und {n} weiterer Termin", other: " und {n} weitere Termine" },
  fr: { one: " et {n} autre date", other: " et {n} autres dates" },
  es: { one: " y {n} fecha más", other: " y {n} fechas más" },
  it: { one: " e {n} altra data", other: " e altre {n} date" },
  pl: { one: " i {n} kolejny termin", other: " i {n} kolejne terminy" },
  zh: { one: " 及另外 {n} 个日期", other: " 及另外 {n} 个日期" },
  ja: { one: " ほか {n} 日程", other: " ほか {n} 日程" },
};

function moreDates(more: number, lang: Lang): string {
  const rule = new Intl.PluralRules(lang === "zh" ? "zh-Hans" : lang === "ja" ? "ja-JP" : lang).select(more);
  const forms = MORE_DATES[lang];
  const template = rule === "one" ? forms.one : forms.other;
  // Polish few (2-4) uses the same "kolejne terminy" as the report's 3.
  const text = lang === "pl" && rule === "many" ? " i {n} kolejnych terminów" : template;
  return text.replace("{n}", String(more));
}

/**
 * Our own one-line summary, written from structured facts only. Used for events whose only
 * description would have come from an editorial source (see INGEST.md, "Content rights").
 */
export function factSummary(
  input: {
    categoryName?: string | null;
    startsAt?: Date | null;
    /** startsAt is a date with no clock time. */
    allDay?: boolean;
    occurrenceCount: number;
    venueName?: string | null;
    city?: string | null;
    priceMin?: number | null;
    priceMax?: number | null;
    isFree?: boolean;
  },
  lang: Lang = "is",
): string {
  const parts: string[] = [];
  if (input.categoryName) parts.push(input.categoryName);
  if (input.startsAt) {
    const day = formatLongDay(input.startsAt, lang);
    const when = input.allDay ? `${day} · ${timeTbc(lang)}` : `${day} ${t(lang).at} ${formatTime(input.startsAt, lang)}`;
    const more = input.occurrenceCount - 1;
    parts.push(more > 0 ? `${when}${moreDates(more, lang)}` : when);
  }
  const place = [input.venueName, input.city].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(", ");
  if (place) parts.push(place);
  const price = formatPrice(input.priceMin ?? null, input.priceMax ?? null, input.isFree, lang);
  if (price) parts.push(price);
  else if (input.isFree) parts.push(forLang(lang, NO_ADMISSION));
  const text = parts.join(" · ");
  if (!text) return "";
  const line = `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
  if (lang === "zh" || lang === "ja") return /[。.]$/.test(line) ? line : `${line}。`;
  return line.endsWith(".") ? line : `${line}.`;
}

/** Human label for a source host, and whether its text may be shown. */
export function sourceInfo(name: string): { label: string; facts: boolean } {
  const a = getAdapter(name);
  return { label: a?.label ?? name, facts: a?.contentPolicy === "facts" };
}
