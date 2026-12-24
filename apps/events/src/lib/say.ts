import phrases from "../messages/phrases.json";
import type { Lang } from "./locale";

const TABLE = phrases as Record<string, Record<string, string>>;

/** Icelandic and English are written at the call site. Other languages use the phrase table. */
export function say(lang: Lang, icelandic: string, english: string): string {
  if (lang === "is") return icelandic;
  if (lang === "en") return english;
  return TABLE[lang]?.[english] ?? english;
}

export function forLang<A, B>(lang: Lang, table: { is: A; en: B }): A | B {
  const extra = table as { is: A; en: B } & Partial<Record<Lang, A | B>>;
  return extra[lang] ?? (lang === "is" ? table.is : table.en);
}
