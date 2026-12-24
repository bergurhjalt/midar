/**
 * Language basics that client components may import: the language codes, localize() and
 * switchLanguage(). Kept apart from lib/i18n.ts so the full dictionary never ships to the browser;
 * client components get their few strings from LangProvider (lib/client-strings.ts).
 */
import { toEnglishPath, toIcelandicPath } from "./en-path";

export const LANGS = ["is", "en", "de", "fr", "es", "it", "pl", "zh", "ja"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "is";

/** Public URL prefix. Icelandic has none. */
export const LANG_PREFIX: Record<Lang, string> = {
  is: "",
  en: "/en",
  de: "/de",
  fr: "/fr",
  es: "/es",
  it: "/it",
  pl: "/pl",
  zh: "/zh",
  ja: "/ja",
};

export const LANG_NAME: Record<Lang, string> = {
  is: "Íslenska",
  en: "English",
  de: "Deutsch",
  fr: "Français",
  es: "Español",
  it: "Italiano",
  pl: "Polski",
  zh: "简体中文",
  ja: "日本語",
};

export const HTML_LANG: Record<Lang, string> = {
  is: "is",
  en: "en",
  de: "de",
  fr: "fr",
  es: "es",
  it: "it",
  pl: "pl",
  zh: "zh-Hans",
  ja: "ja",
};

export const isLang = (v: unknown): v is Lang => typeof v === "string" && (LANGS as readonly string[]).includes(v);
export const toLang = (v: unknown): Lang => (isLang(v) ? v : DEFAULT_LANG);

const PREFIXES = LANGS.filter((lang) => lang !== "is");

/** Language prefix on a public path, if the path has one. */
export function langFromPath(pathname: string): Lang | null {
  for (const lang of PREFIXES) {
    const prefix = LANG_PREFIX[lang];
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return lang;
  }
  return null;
}

/** Strip the language prefix and turn English segments back into the Icelandic route segments. */
export function barePath(pathname: string): string {
  const lang = langFromPath(pathname);
  if (!lang) return pathname;
  const prefix = LANG_PREFIX[lang];
  const rest = pathname === prefix ? "/" : pathname.slice(prefix.length) || "/";
  return toIcelandicPath(rest);
}

/** "/vidburdir" → "/de/events" outside Icelandic. Leaves absolute URLs, API and admin paths alone. The query string is kept. */
export function localize(href: string, lang: Lang): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  if (/^\/(api|admin|dagatal|_next|media)(\/|$)/.test(href)) return href;
  if (langFromPath(href.split("?")[0] ?? href)) return href;
  if (lang === DEFAULT_LANG) return href;
  const qIndex = href.indexOf("?");
  const path = qIndex === -1 ? href : href.slice(0, qIndex);
  const query = qIndex === -1 ? "" : href.slice(qIndex);
  const english = toEnglishPath(path);
  const prefix = LANG_PREFIX[lang];
  return english === "/" ? `${prefix}${query}` : `${prefix}${english}${query}`;
}

/** The same page in another language. `pathname` is what the browser shows; `search` is kept. */
export function switchLanguage(pathname: string, to: Lang, search = ""): string {
  const bare = barePath(pathname);
  const query = search && search !== "?" ? (search.startsWith("?") ? search : `?${search}`) : "";
  return localize(`${bare}${query}`, to);
}

/** Fills "{name}" placeholders in a client string. */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}
