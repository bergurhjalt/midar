import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { LanguageHint } from "@/components/language-hint";
import { LangProvider } from "@/components/lang";
import { SavedProvider } from "@/components/saved";
import { BottomNav, Footer, Header } from "@/components/site-chrome";
import { themeScript } from "@/components/theme-toggle";
import { clientStrings } from "@/lib/client-strings";
import { fontClassName } from "@/lib/fonts";
import { HTML_LANG, isLang, LANGS, t, toLang } from "@/lib/i18n";
import { SITE_DEFAULTS, SITE_NAME, SITE_URL } from "@/lib/site";
import "../globals.css";

// Only /is (internal, via the proxy rewrite) and the public prefixes exist; anything else is a 404.
// dynamicParams stays true so a plan slug that was not built yet can be generated on demand.
// An unknown language still calls notFound() below.
export const dynamicParams = true;
export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4efe6" },
    { media: "(prefers-color-scheme: dark)", color: "#121110" },
  ],
};

/** The default title and description in the page's own language, also for an English 404. */
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: SITE_DEFAULTS[lang].title, template: `%s · ${SITE_NAME}` },
    description: SITE_DEFAULTS[lang].description,
    applicationName: SITE_NAME,
    openGraph: { siteName: SITE_NAME, locale: t(lang).ogLocale, type: "website" },
    twitter: { card: "summary_large_image" },
  };
}

export default async function SiteLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params;
  if (!isLang(raw)) notFound();
  const lang = raw;
  const s = t(lang);
  return (
    // suppressHydrationWarning: the theme script sets data-theme on <html> before React hydrates.
    // lang comes from the route, so a prerendered page already has the right language in the first byte.
    <html lang={HTML_LANG[lang]} dir="ltr" className={fontClassName} suppressHydrationWarning>
      <body className="min-h-dvh font-sans antialiased">
        {/*
          No explicit <head> here: with one, React now and then hydrated the first element of <body>
          against <head>'s children (#418, docs/DECISIONS.md 2026-12-22). The theme script runs first in
          <body> instead, still before anything paints.
        */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <LangProvider lang={lang} strings={clientStrings(lang)}>
          <SavedProvider>
            <div lang={s.htmlLang}>
              <a
                href="#efni"
                className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-4 focus-visible:top-4 focus-visible:z-[60] focus-visible:inline-flex focus-visible:min-h-12 focus-visible:items-center focus-visible:rounded-full focus-visible:bg-fg focus-visible:px-4 focus-visible:text-bg"
              >
                {s.skip}
              </a>
              {/* Header and bottom nav read the pathname on the client; their own boundaries keep a mismatch there out of the page. */}
              <LanguageHint lang={lang} />
              {/* Same height as the painted header, so the home does not jump when the bar arrives. */}
              <Suspense fallback={<div className="h-[110px] border-b border-line" aria-hidden />}>
                <Header lang={lang} />
              </Suspense>
              <main id="efni" className="pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">{children}</main>
              <Footer lang={lang} />
              <Suspense fallback={null}>
                <BottomNav lang={lang} />
              </Suspense>
            </div>
          </SavedProvider>
        </LangProvider>
      </body>
    </html>
  );
}
