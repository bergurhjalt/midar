import { CATEGORIES, categoryDef } from "./categories";
import { EN_SEGMENT, oldEnglishPath, toIcelandicPath } from "./en-path";
import { LANG_PREFIX, langFromPath, localize, type Lang } from "./i18n";

/** A film path segment: lowercase, Icelandic letters kept, every other run of characters one hyphen. */
export function filmSlug(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9ðþæöáéíóúý]+/gi, "-").replace(/^-|-$/g, "");
}

/** A category slug, its path, or the English path segment. */
function categoryTarget(key: string) {
  const slug = key.toLocaleLowerCase("is");
  return categoryDef(slug) ?? CATEGORIES.find((c) => c.path === `/${slug}` || EN_SEGMENT[c.path.slice(1)] === slug);
}

function decode(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

/** Icelandic paths (no /en prefix) that moved. */
const MOVED_IS: Record<string, string> = { "/ideas": "/hugmyndir", "/deit": "/hugmyndir", "/skipuleggja": "/hugmyndir" };
/** English paths, after the /en prefix, that moved. Checked before the old-slug rule, so each is one hop. */
const MOVED_EN: Record<string, string> = { "/deit": "/ideas", "/date": "/ideas", "/hugmyndir": "/ideas", "/plan": "/ideas" };

/**
 * Where an old URL now lives, or null when the path is current. Every answer is a 308, so the
 * method and body survive and search engines move the page for good. One hop, never a chain:
 * /en/bio/Avengers%20Doomsday goes straight to /en/cinema/avengers-doomsday.
 * `pathname` is as the browser sent it (percent-encoded); the query string is kept by the caller.
 */
export function legacyRedirect(pathname: string): string | null {
  const prefixed = langFromPath(pathname);
  const lang: Lang = prefixed ?? "is";
  const prefix = prefixed ? LANG_PREFIX[prefixed] : "";
  const rest = prefixed ? pathname.slice(prefix.length) || "/" : pathname;
  const moved = (prefixed ? MOVED_EN : MOVED_IS)[rest.replace(/\/$/, "") || "/"];
  if (moved) return localize(moved, lang);

  // Old category URLs, including /flokkar/bio and /en/categories/music. One hop to the current page.
  const category = /^\/(?:flokkar|categories)\/([^/]+)\/?$/.exec(rest);
  if (category) {
    const key = decode(category[1]!);
    const def = key ? categoryTarget(key) : undefined;
    if (def) {
      const target = localize(def.path, lang);
      if (target !== pathname.replace(/\/$/, "")) return target;
    }
  }

  const english = prefixed ? oldEnglishPath(pathname) : null;
  const internal = prefixed ? toIcelandicPath(english ? english.slice(prefix.length) : rest) : rest;
  const film = internal.match(/^\/bio\/([^/]+)(\/.*)?$/);
  if (film) {
    const raw = decode(film[1]!);
    if (raw == null) return english;
    const slug = filmSlug(raw);
    if (slug && slug !== raw) return localize(`/bio/${slug}${film[2] ?? ""}`, lang);
  }
  return english;
}
