import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { LangProvider } from "@/components/lang";
import { SavedProvider } from "@/components/saved";
import { BottomNav, Footer, Header } from "@/components/site-chrome";
import { clientStrings } from "@/lib/client-strings";
import { isLang, LANGS, t } from "@/lib/i18n";

// Only /is (internal, via the proxy rewrite) and /en exist; anything else is a 404.
export const dynamicParams = false;
export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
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
          <Suspense fallback={null}>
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
