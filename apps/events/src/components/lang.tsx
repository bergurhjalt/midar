"use client";

import NextLink from "next/link";
import { createContext, useContext, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { localize, type Lang } from "@/lib/i18n";

const LangCtx = createContext<Lang>("is");

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LangCtx.Provider value={lang}>{children}</LangCtx.Provider>;
}

export const useLang = () => useContext(LangCtx);

/**
 * next/link that keeps the reader in their language: "/vidburdir" becomes "/en/vidburdir" on
 * English pages. Usable from server components (it is a client component that reads context).
 */
export function Link({ href, ...props }: Omit<ComponentPropsWithoutRef<typeof NextLink>, "href"> & { href: string }) {
  const lang = useLang();
  return <NextLink href={localize(href, lang)} {...props} />;
}
