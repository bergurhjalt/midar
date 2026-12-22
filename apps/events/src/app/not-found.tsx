import { headers } from "next/headers";
import { LangProvider } from "@/components/lang";
import type { Metadata } from "next";
import { NotFoundPoster, notFoundTitle } from "@/components/not-found-poster";
import { SavedProvider } from "@/components/saved";
import { BottomNav, Footer, Header } from "@/components/site-chrome";
import { clientStrings } from "@/lib/client-strings";
import { toLang } from "@/lib/locale";

export async function generateMetadata(): Promise<Metadata> {
  return { title: notFoundTitle(toLang((await headers()).get("x-midar-lang"))), robots: { index: false } };
}

/**
 * Unknown paths outside the [lang] tree (no route matched the rewrite), including detail slugs the
 * proxy found no page for. The proxy sets x-midar-lang, so an English path gets English chrome.
 */
export default async function RootNotFound() {
  const lang = toLang((await headers()).get("x-midar-lang"));
  return (
    <LangProvider lang={lang} strings={clientStrings(lang)}>
      <SavedProvider>
        <Header lang={lang} />
        <main id="efni">
          <NotFoundPoster lang={lang} />
        </main>
        <Footer lang={lang} />
        <BottomNav lang={lang} />
      </SavedProvider>
    </LangProvider>
  );
}
