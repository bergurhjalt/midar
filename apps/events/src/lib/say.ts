import phrases from "../messages/phrases.json";
import type { Lang } from "./locale";

const TABLE = phrases as Record<string, Record<string, string>>;

const fill = (template: string, vars?: Record<string, string | number>) =>
  vars ? template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match)) : template;

/** Icelandic and English are written at the call site. Other languages use the phrase table. Templates may use {name} placeholders. */
export function say(lang: Lang, icelandic: string, english: string, vars?: Record<string, string | number>): string {
  if (lang === "is") return fill(icelandic, vars);
  if (lang === "en") return fill(english, vars);
  return fill(TABLE[lang]?.[english] ?? english, vars);
}

export function forLang<A, B>(lang: Lang, table: { is: A; en: B }): A | B {
  const extra = table as { is: A; en: B } & Partial<Record<Lang, A | B>>;
  return extra[lang] ?? (lang === "is" ? table.is : table.en);
}
