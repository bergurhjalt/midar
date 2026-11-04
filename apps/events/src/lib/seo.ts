import type { Metadata } from "next";
import { localize, type Lang } from "./i18n";

/** Canonical for this language plus hreflang alternates. `path` is the Icelandic (unprefixed) path. */
export function alternates(path: string, lang: Lang): Metadata["alternates"] {
  return {
    canonical: localize(path, lang),
    languages: { is: path, en: localize(path, "en"), "x-default": path },
  };
}
