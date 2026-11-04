import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { LangProvider } from "@/components/lang";
import { SavedProvider } from "@/components/saved";
import { BottomNav, Footer, Header } from "@/components/site-chrome";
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
    <LangProvider lang={lang}>
      <SavedProvider>
        {/* The root <html> is Icelandic; English pages mark their content so screen readers switch voice. */}
        <div lang={s.htmlLang}>
          <a
            href="#efni"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-fg focus:px-4 focus:py-2 focus:text-bg"
          >
            {s.skip}
          </a>
          <Header lang={lang} />
          <main id="efni">{children}</main>
          <Footer lang={lang} />
          <BottomNav lang={lang} />
        </div>
      </SavedProvider>
    </LangProvider>
  );
}
