"use client";

import NextLink from "next/link";
import { createContext, useContext, type ComponentPropsWithoutRef, type ReactNode } from "react";
import type { ClientStrings } from "@/lib/client-strings";
import { localize, type Lang } from "@/lib/locale";

const LangCtx = createContext<{ lang: Lang; strings: ClientStrings | null }>({ lang: "is", strings: null });

/** The page language and the client strings for it (lib/client-strings.ts), passed in by the server layout. */
export function LangProvider({ lang, strings, children }: { lang: Lang; strings: ClientStrings; children: ReactNode }) {
  return <LangCtx.Provider value={{ lang, strings }}>{children}</LangCtx.Provider>;
}

export const useLang = () => useContext(LangCtx).lang;

/** Client strings for the page language. Throws outside LangProvider, which would be a wiring bug. */
export function useStrings(): ClientStrings {
  const strings = useContext(LangCtx).strings;
  if (!strings) throw new Error("useStrings() outside LangProvider");
  return strings;
}

/**
 * next/link that keeps the reader in their language: "/vidburdir" becomes "/en/vidburdir" on
 * English pages. Usable from server components (it is a client component that reads context).
 */
export function Link({ href, ...props }: Omit<ComponentPropsWithoutRef<typeof NextLink>, "href"> & { href: string }) {
  const lang = useLang();
  return <NextLink href={localize(href, lang)} {...props} />;
}
