"use client";

import { useSyncExternalStore } from "react";
import { LANG_NAME, LANGS, switchLanguage, type Lang } from "@/lib/locale";

const KEY = "midar_lang_hint";

function preferred(): Lang | null {
  const tags = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const tag of tags) {
    const base = tag.toLowerCase().split("-")[0];
    if (base === "zh") return "zh";
    if ((LANGS as readonly string[]).includes(base ?? "")) return base as Lang;
  }
  return null;
}

function subscribe() {
  return () => {};
}

/** Suggests a language from the browser. Never redirects. */
export function LanguageHint({ lang }: { lang: Lang }) {
  const offer = useSyncExternalStore(
    subscribe,
    () => {
      try {
        if (sessionStorage.getItem(KEY)) return null;
      } catch {
        return null;
      }
      const want = preferred();
      return want && want !== lang ? want : null;
    },
    () => null,
  );
  if (!offer) return null;
  const href = switchLanguage(window.location.pathname, offer, window.location.search);
  return (
    <p className="border-b border-line bg-paper-2 px-4 py-2 text-sm">
      <a href={href} hrefLang={offer} lang={offer} className="inline-flex min-h-12 items-center font-semibold underline">
        {LANG_NAME[offer]}
      </a>
      <button
        type="button"
        className="ml-3 inline-flex min-h-12 items-center px-2"
        onClick={() => {
          try {
            sessionStorage.setItem(KEY, "1");
          } catch {
            /* ignore */
          }
          window.location.reload();
        }}
      >
        ×
      </button>
    </p>
  );
}
