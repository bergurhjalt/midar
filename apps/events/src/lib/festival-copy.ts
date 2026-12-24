import { KNOWN_FESTIVALS, type FestivalDef } from "@midar/ingest";
import type { Lang } from "./i18n";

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

/**
 * The festival description to show, and its language. Our own seeded text (current or an earlier
 * version still in the database) is shown in the reader's language. Text an admin wrote is shown
 * as written and marked Icelandic, so an English page never passes it off as English.
 */
export function festivalDescription(f: { slug: string; description: string | null }, lang: Lang, defs: FestivalDef[] = KNOWN_FESTIVALS): { text: string; lang: Lang } | null {
  const def = defs.find((d) => d.slug === f.slug);
  const ours = def && (f.description == null || f.description === def.description || def.replaces?.includes(f.description));
  if (ours && def.description) {
    if (lang === "is") return { text: def.description, lang: "is" };
    if (lang === "en") return def.descriptionEn ? { text: def.descriptionEn, lang: "en" } : null;
    const text = FESTIVAL_TEXT[def.slug]?.[lang];
    return text ? { text, lang } : null;
  }
  return f.description ? { text: f.description, lang: "is" } : null;
}
