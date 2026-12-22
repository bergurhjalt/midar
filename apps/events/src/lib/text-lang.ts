import type { Lang } from "./i18n";

const ICELANDIC = /[þðæöáéíóúý]/giu;
const ENGLISH_WORDS = /\b(the|and|with|for|of|is|are|this|from|will)\b/gi;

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
