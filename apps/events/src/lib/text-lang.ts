import type { Lang } from "./i18n";

const IS_LETTERS = /[þðæöáéíóúýÞÐÆÖÁÉÍÓÚÝ]/;
const EN_WORDS = /(\b(the|of|and|cathedral|church|museum|hall|house|library|gallery|centre|center|theatre|theater|art|city|concert|square|harbour)\b|['’]s\b)/i;
const ICELANDIC = /[þðæöáéíóúý]/giu;
const ENGLISH_WORDS = /\b(the|and|with|for|of|is|are|this|from|will)\b/gi;

/**
 * True for a name written in English only ("Reykjavik’s Lutheran Cathedral"): no Icelandic letters and
 * at least one common English word. An Icelandic page marks such text lang="en" so screen readers
 * read it in English. A bare name ("Harpa", "Iðnó") is not English.
 */
export function isEnglishOnly(s: string | null | undefined): boolean {
  if (!s) return false;
  return !IS_LETTERS.test(s) && EN_WORDS.test(s);
}

/**
 * The language a source text is written in, for its `lang` attribute: Icelandic or English. Most
 * sources write Icelandic; a text with almost no Icelandic letters and common English words is
 * English (The Reykjavík Grapevine, festival sites). When unsure, Icelandic.
 */
export function textLang(text: string | null | undefined): Lang {
  if (!text) return "is";
  const letters = text.replace(/[^\p{L}]/gu, "").length || 1;
  const icelandic = (text.match(ICELANDIC) ?? []).length;
  const words = text.split(/\s+/).length || 1;
  const english = (text.match(ENGLISH_WORDS) ?? []).length;
  return icelandic / letters < 0.03 && english / words > 0.04 ? "en" : "is";
}
