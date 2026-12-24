import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Archivo, Instrument_Sans, Instrument_Serif } from "next/font/google";
import type { ReactNode } from "react";
import { themeScript } from "@/components/theme-toggle";
import { SITE_DEFAULTS, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

// Plakat type (DESIGN.md §1): Archivo on the width axis for posters, Instrument Sans for text,
// Instrument Serif italic for dates and accents. Every Icelandic letter (á ð é í ó ú ý þ æ ö) is in
// latin-ext is loaded as well, so Polish letters (ą ć ę ł ń ó ś ź ż) are in the same faces.
// Faces use font-display: swap and are not preloaded, so the LCP image is not sharing the first download window with three font files.
const display = Archivo({
  subsets: ["latin", "latin-ext"],
  variable: "--ff-display",
  display: "swap",
  weight: "variable",
  axes: ["wdth"],
  preload: false,
});
const text = Instrument_Sans({ subsets: ["latin", "latin-ext"], variable: "--ff-text", display: "swap", weight: "variable", preload: false });
const serif = Instrument_Serif({ subsets: ["latin", "latin-ext"], variable: "--ff-serif", display: "swap", weight: "400", style: "italic", preload: false });

/** Defaults in the request's language. Unknown paths (the 404) render here, outside app/[lang]. */
export async function generateMetadata(): Promise<Metadata> {
  const headerLang = (await headers()).get("x-midar-lang");
  const lang = headerLang === "en" || headerLang === "de" || headerLang === "fr" || headerLang === "es" || headerLang === "it" || headerLang === "pl" || headerLang === "zh" || headerLang === "ja" ? headerLang : "is";
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: SITE_DEFAULTS[lang].title, template: `%s · ${SITE_NAME}` },
    description: SITE_DEFAULTS[lang].description,
    applicationName: SITE_NAME,
    openGraph: { siteName: SITE_NAME, locale: ({ is: "is_IS", en: "en_GB", de: "de_DE", fr: "fr_FR", es: "es_ES", it: "it_IT", pl: "pl_PL", zh: "zh_CN", ja: "ja_JP" } as Record<string, string>)[lang], type: "website" },
    twitter: { card: "summary_large_image" },
    alternates: { canonical: "/" },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4efe6" },
    { media: "(prefers-color-scheme: dark)", color: "#121110" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const headerLang = (await headers()).get("x-midar-lang");
  const lang = headerLang === "en" || headerLang === "de" || headerLang === "fr" || headerLang === "es" || headerLang === "it" || headerLang === "pl" || headerLang === "zh" || headerLang === "ja" ? headerLang : "is";
  return (
    // suppressHydrationWarning: the theme script sets data-theme on <html> before React hydrates.
    <html lang={lang === "zh" ? "zh-Hans" : lang} dir="ltr" className={`${display.variable} ${text.variable} ${serif.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh font-sans antialiased">
        {/*
          No explicit <head> here: with one, React now and then hydrated the first element of <body>
          against <head>'s children (#418, docs/DECISIONS.md 2026-12-22). The theme script runs first in
          <body> instead, still before anything paints. (next/script beforeInteractive only queues it
          for the Next runtime in the App Router, which would flash the light theme.)
        */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {children}
      </body>
    </html>
  );
}
