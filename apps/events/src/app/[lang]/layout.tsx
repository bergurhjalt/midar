import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { LanguageHint } from "@/components/language-hint";
import { LangProvider } from "@/components/lang";
import { SavedProvider } from "@/components/saved";
import { BottomNav, Footer, Header } from "@/components/site-chrome";
import { clientStrings } from "@/lib/client-strings";
import { isLang, LANGS, t, toLang } from "@/lib/i18n";
import { SITE_DEFAULTS, SITE_NAME } from "@/lib/site";

// Only /is (internal, via the proxy rewrite) and /en exist; anything else is a 404.
// dynamicParams stays true so a plan slug that was not built yet can be generated on demand.
// An unknown language still calls notFound() below.
export const dynamicParams = true;
export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

/** The default title and description in the page's own language, also for an English 404. */
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: { default: SITE_DEFAULTS[lang].title, template: `%s · ${SITE_NAME}` },
    description: SITE_DEFAULTS[lang].description,
    openGraph: { siteName: SITE_NAME, locale: t(lang).ogLocale, type: "website" },
  };
}

export default async function SiteLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const s = t(lang);
  return (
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
  );
}
