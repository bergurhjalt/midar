const IS_LETTERS = /[þðæöáéíóúýÞÐÆÖÁÉÍÓÚÝ]/;
const EN_WORDS = /(\b(the|of|and|cathedral|church|museum|hall|house|library|gallery|centre|center|theatre|theater|art|city|concert|square|harbour)\b|['’]s\b)/i;

/**
 * True for a name written in English only ("Reykjavik’s Lutheran Cathedral"): no Icelandic letters and
 * at least one common English word. An Icelandic page marks such text lang="en" so screen readers
 * read it in English. A bare name ("Harpa", "Iðnó") is not English.
 */
export function isEnglishOnly(s: string | null | undefined): boolean {
  if (!s) return false;
  return !IS_LETTERS.test(s) && EN_WORDS.test(s);
}
