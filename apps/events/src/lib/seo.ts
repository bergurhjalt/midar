import type { Metadata } from "next";
import { localize, t, type Lang } from "./i18n";
import { SITE_NAME, absoluteUrl } from "./site";

/** Canonical for this language plus hreflang alternates. `path` is the Icelandic (unprefixed) path. */
export function alternates(path: string, lang: Lang): Metadata["alternates"] {
  return {
    canonical: localize(path, lang),
    languages: { is: path, en: localize(path, "en"), "x-default": path },
  };
}

/** Search results show about 155 characters of a description and 60 of a title. */
export const DESCRIPTION_MAX = 155;
export const TITLE_MAX = 60;
/** The layout template adds " · miðar" to every page title. */
const TITLE_SUFFIX = ` · ${SITE_NAME}`.length;

const squash = (s: string) => s.replace(/\s+/g, " ").trim();

/** Cuts at the last word boundary at or before `max`, without a dangling comma or colon. */
export function trimAtWord(text: string, max = DESCRIPTION_MAX): string {
  const clean = squash(text);
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max + 1);
  const space = cut.lastIndexOf(" ");
  return (space > max * 0.6 ? cut.slice(0, space) : clean.slice(0, max)).replace(/[\s,;:·]+$/, "");
}

/**
 * A meta description from sentences we can stand behind (our own copy or verified facts), in
 * order. Sentences are added while they fit in `max`; the first one is trimmed at a word if it is
 * too long on its own. A short result stays short: nothing is invented to reach a length.
 */
export function buildDescription(sentences: (string | null | undefined | false)[], max = DESCRIPTION_MAX): string {
  const parts = sentences.filter((s): s is string => Boolean(s && s.trim())).map(squash);
  if (parts.length === 0) return "";
  let out = trimAtWord(parts[0]!, max);
  for (const next of parts.slice(1)) {
    if (out.length + 1 + next.length > max) continue;
    out = `${out} ${next}`;
  }
  return out;
}

/**
 * A page title from the most to the least important part ("Jólatónleikar", "Harpa", "21. des."),
 * joined with commas. Later parts are left out when they would push the title, with the
 * " · miðar" suffix, past 60 characters. The first part is always kept.
 */
export function buildTitle(parts: (string | null | undefined | false)[], max = TITLE_MAX): string {
  const clean = parts.filter((p): p is string => Boolean(p && p.trim())).map(squash);
  const budget = max - TITLE_SUFFIX;
  let out = clean[0] ?? "";
  for (const next of clean.slice(1)) {
    if (out.toLocaleLowerCase("is").includes(next.toLocaleLowerCase("is"))) continue;
    if (out.length + 2 + next.length > budget) continue;
    out = `${out}, ${next}`;
  }
  return out;
}

/**
 * A document title of 50 to 60 characters including " · miðar", using only the facts given.
 * A first part that is already too long is cut at a word. Nothing is invented to reach 50.
 */
export function fitTitle(parts: (string | null | undefined | false)[], lang: "is" | "en" = "is"): string {
  const suffix = ` · ${SITE_NAME}`;
  let out = buildTitle(parts, TITLE_MAX);
  if (out.length + suffix.length > TITLE_MAX) out = trimAtWord(out, TITLE_MAX - suffix.length);
  // Source names can carry a long dash. The document title does not.
  out = out.replaceAll("—", ", ").replaceAll("–", ", ").replace(/\s+,/g, ",").replace(/\s+/g, " ").trim();
  if (out.length + suffix.length < 50) {
    const extras = lang === "en" ? ["in Iceland", "Iceland"] : ["á Íslandi", "Ísland"];
    const hasCountry = out.toLocaleLowerCase("is").includes("ísland") || out.toLocaleLowerCase("en").includes("iceland");
    if (!hasCountry) {
      for (const extra of extras) {
        if (out.length + 2 + extra.length + suffix.length <= TITLE_MAX) {
          out = `${out}, ${extra}`;
          break;
        }
      }
    }
  }
  if (out.length + suffix.length < 50) {
    const site = lang === "en" ? "on miðar" : "á miðar";
    if (out.length + 2 + site.length + suffix.length <= TITLE_MAX) out = `${out}, ${site}`;
  }
  return out;
}

/**
 * Open Graph for one page. A page that sets openGraph replaces the layout's whole object, so the
 * site name, locale, type and url are always set here. Images must be absolute.
 */
export function openGraph(input: { path: string; lang: Lang; title?: string; description?: string; image?: string | null; type?: "website" | "article" }): NonNullable<Metadata["openGraph"]> {
  const image = input.image ? (input.image.startsWith("http") ? input.image : absoluteUrl(input.image)) : null;
  return {
    siteName: SITE_NAME,
    locale: t(input.lang).ogLocale,
    type: input.type ?? "website",
    url: localize(input.path, input.lang),
    title: input.title,
    description: input.description,
    // A page that sets openGraph replaces the file-based image, so fall back to the site card.
    images: [image ?? absoluteUrl("/opengraph-image")],
  };
}

/** An absolute URL for JSON-LD, which search engines read without a base. */
export function absoluteImage(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  return url.startsWith("http") ? url : absoluteUrl(url);
}

/** JSON-LD date-time with an explicit offset ("2026-12-21T20:00:00+00:00"). Iceland is UTC+0 all year. */
export function isoOffset(d: Date | null | undefined): string | undefined {
  return d ? d.toISOString().replace(/\.\d{3}Z$/, "+00:00").replace(/Z$/, "+00:00") : undefined;
}
