import type { ComponentPropsWithoutRef } from "react";
import type { Lang } from "@/lib/locale";
import { forLang } from "@/lib/say";

export const NEW_TAB_TEXT: Record<Lang, string> = {
  is: "(opnast í nýjum flipa)",
  en: "(opens in a new tab)",
  de: "(öffnet in einem neuen Tab)",
  fr: "(s’ouvre dans un nouvel onglet)",
  es: "(se abre en una pestaña nueva)",
  it: "(si apre in una nuova scheda)",
  pl: "(otwiera się w nowej karcie)",
  zh: "（在新标签页中打开）",
  ja: "（新しいタブで開きます）",
};

/**
 * A link to another site. Opens in a new tab with rel="noopener noreferrer" and says so to screen
 * readers. Plain markup, so server and client components can both use it. `newTab={false}` keeps
 * the reader in this tab (still noopener, no announcement needed).
 */
export function ExternalLink({ lang, newTab = true, children, ...props }: Omit<ComponentPropsWithoutRef<"a">, "target" | "rel"> & { lang: Lang; newTab?: boolean }) {
  return (
    <a {...props} target={newTab ? "_blank" : undefined} rel="noopener noreferrer">
      {children}
      {newTab ? <span className="sr-only"> {forLang(lang, NEW_TAB_TEXT)}</span> : null}
    </a>
  );
}
