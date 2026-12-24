import { KNOWN_FESTIVALS, type FestivalDef } from "@midar/ingest";
import type { Lang } from "./i18n";
import { textLang } from "./text-lang";

export type DescriptionI18n = Partial<Record<string, string>> | null | undefined;

/** Our own festival text, shown in the reader's language. Admin text is not in this table. */
const FESTIVAL_TEXT: Record<string, Partial<Record<Lang, string>>> = {
  "iceland-airwaves-2026": {
    de: "Das Musikfestival Iceland Airwaves in der Innenstadt von Reykjavík: drei Tage neue Musik an den Spielstätten der Stadt und ein Off-Venue-Programm in Plattenläden, Cafés und Bars, bei dem es in der Regel keinen Eintritt gibt.",
    fr: "Le festival de musique Iceland Airwaves au centre de Reykjavík : trois jours de nouvelle musique dans les salles de la ville, et un programme hors salle dans des disquaires, des cafés et des bars où il n’y a en général pas de droit d’entrée.",
    es: "El festival de música Iceland Airwaves en el centro de Reykjavík: tres días de música nueva en las salas de la ciudad, y un programa fuera de las salas en tiendas de discos, cafés y bares donde por lo general no hay cargo de entrada.",
    it: "Il festival musicale Iceland Airwaves nel centro di Reykjavík: tre giorni di nuova musica nei locali della città, e un programma fuori sede in negozi di dischi, caffè e bar dove di solito non c’è un costo d’ingresso.",
    pl: "Festiwal muzyczny Iceland Airwaves w centrum Reykjavíku: trzy dni nowej muzyki w klubach miasta oraz program poza scenami w sklepach płytowych, kawiarniach i barach, gdzie zwykle nie ma opłaty za wstęp.",
    zh: "雷克雅未克市中心的 Iceland Airwaves 音乐节：三天新音乐，分布在城里的演出场地，另有唱片店、咖啡馆和酒吧的场外节目，通常无需门票。",
    ja: "レイキャヴィーク中心部の音楽祭 Iceland Airwaves。市内の会場で3日間にわたり新しい音楽が演奏され、レコード店、カフェ、バーでは会場外のプログラムがあり、多くの場合入場料はかかりません。",
  },
};

function clean(value: string | null | undefined): string | null {
  const text = value?.trim();
  return text ? text : null;
}

/**
 * Editorial text in the page language when a translation exists, otherwise English.
 * Icelandic editorial text is not shown on the other languages.
 */
export function editorialDescription(input: { description: string | null; descriptionI18n?: DescriptionI18n; descriptionEn?: string | null }, lang: Lang): { text: string; lang: Lang } | null {
  const i18n = input.descriptionI18n ?? {};
  if (lang === "is") {
    const text = clean(input.description);
    return text ? { text, lang: "is" } : null;
  }
  const own = clean(i18n[lang]) ?? (lang === "en" ? clean(input.descriptionEn) : null);
  if (own) return { text: own, lang };
  const english = clean(i18n.en) ?? clean(input.descriptionEn);
  if (english) return { text: english, lang: "en" };
  return null;
}

/**
 * The festival description to show, and its language. Our own seeded text is shown in the reader's
 * language. Editorial text uses the page language, then English. Icelandic editorial text is not
 * shown on the other languages.
 */
export function festivalDescription(
  f: { slug: string; description: string | null; descriptionI18n?: DescriptionI18n },
  lang: Lang,
  defs: FestivalDef[] = KNOWN_FESTIVALS,
): { text: string; lang: Lang } | null {
  const def = defs.find((d) => d.slug === f.slug);
  const ours = def && (f.description == null || f.description === def.description || def.replaces?.includes(f.description));
  if (ours && def.description) {
    if (lang === "is") return { text: def.description, lang: "is" };
    if (lang === "en") return def.descriptionEn ? { text: def.descriptionEn, lang: "en" } : null;
    const text = FESTIVAL_TEXT[def.slug]?.[lang];
    if (text) return { text, lang };
    return def.descriptionEn ? { text: def.descriptionEn, lang: "en" } : null;
  }
  return editorialDescription({ description: f.description, descriptionI18n: f.descriptionI18n }, lang);
}

/**
 * Venue blurbs an editor wrote follow the same rule. A description that is not Icelandic is source
 * text and stays in its own language.
 */
export function venueDescription(venue: { description: string | null; descriptionI18n?: DescriptionI18n }, lang: Lang): { text: string; lang: string } | null {
  const editorial = editorialDescription(venue, lang);
  if (editorial) return editorial;
  const source = clean(venue.description);
  if (!source || lang === "is") return null;
  if (textLang(source) === "is" && !clean(venue.descriptionI18n?.en) && !clean(venue.descriptionI18n?.[lang])) return null;
  return { text: source, lang: textLang(source) };
}
