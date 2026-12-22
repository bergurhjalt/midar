/**
 * Language basics that client components may import: the language codes, localize() and
 * switchLanguage(). Kept apart from lib/i18n.ts so the full dictionary never ships to the browser;
 * client components get their few strings from LangProvider (lib/client-strings.ts).
 */
import { toEnglishPath, toIcelandicPath } from "./en-path";

export const LANGS = ["is", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "is";

export const isLang = (v: unknown): v is Lang => v === "is" || v === "en";
export const toLang = (v: unknown): Lang => (isLang(v) ? v : DEFAULT_LANG);

/** "/vidburdir" → "/en/vidburdir" in English. Leaves absolute URLs, API and admin paths alone. The query string is kept. */
export function localize(href: string, lang: Lang): string {
  if (lang === DEFAULT_LANG || !href.startsWith("/") || href.startsWith("//")) return href;
  if (/^\/(api|admin|dagatal|_next|media)(\/|$)/.test(href) || href.startsWith("/en/") || href === "/en" || href.startsWith("/en?")) return href;
  const qIndex = href.indexOf("?");
  const path = qIndex === -1 ? href : href.slice(0, qIndex);
  const query = qIndex === -1 ? "" : href.slice(qIndex);
  if (path === "/deit" || path.startsWith("/deit/")) return `/en/ideas${query}`;
  const english = toEnglishPath(path);
  return english === "/" ? `/en${query}` : `/en${english}${query}`;
}

/** The same page in the other language. `pathname` is what the browser shows; `search` (with or without "?") is kept. */
export function switchLanguage(pathname: string, to: Lang, search = ""): string {
  let bare = pathname === "/en" ? "/" : pathname.startsWith("/en/") ? pathname.slice(3) : pathname;
  bare = toIcelandicPath(bare);
  const query = search && search !== "?" ? (search.startsWith("?") ? search : `?${search}`) : "";
  return localize(`${bare}${query}`, to);
}

/** Fills "{name}" placeholders in a client string. */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}
