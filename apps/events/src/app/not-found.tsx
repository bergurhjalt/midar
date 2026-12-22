import { headers } from "next/headers";
import { LangProvider } from "@/components/lang";
import { SavedProvider } from "@/components/saved";
import { BottomNav, Footer, Header } from "@/components/site-chrome";
import { ButtonLink, Container } from "@/components/ui";
import { t } from "@/lib/i18n";

/**
 * Unknown paths outside the [lang] tree (no route matched the rewrite), including detail slugs the
 * proxy found no page for. The proxy sets x-midar-lang, so an English path gets English chrome.
 * Same poster as the site 404.
 */
export default async function RootNotFound() {
  const lang = (await headers()).get("x-midar-lang") === "en" ? "en" : "is";
  const s = t(lang).notFound;
  return (
    <LangProvider lang={lang}>
      <SavedProvider>
        <Header lang={lang} />
        <main id="efni">
          <Container className="pt-16">
            <div className="print mx-auto max-w-md rounded-sm bg-ink p-8 text-paper" style={{ boxShadow: "var(--shadow-pin)" }}>
              <p className="eyebrow opacity-80">404</p>
              <h1 className="plakat mt-2 text-5xl">{s.title}</h1>
              <p className="mt-4 opacity-85">{s.sub}</p>
              <ButtonLink href="/" variant="primary" className="mt-6">
                {s.home}
              </ButtonLink>
            </div>
          </Container>
        </main>
        <Footer lang={lang} />
        <BottomNav lang={lang} />
      </SavedProvider>
    </LangProvider>
  );
}
