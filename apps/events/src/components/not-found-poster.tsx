import { Search } from "lucide-react";
import { localize, type Lang } from "@/lib/locale";
import { SITE_NAME } from "@/lib/site";
import { Link } from "./lang";
import { buttonClass, Container } from "./ui";
import { forLang } from "@/lib/say";

const COPY = {
  is: {
    head: `Síða fannst ekki · ${SITE_NAME}`,
    title: "Síðan fannst ekki",
    sub: "Hlekkurinn er úreltur eða rangt skrifaður. Prófaðu leitina eða farðu á forsíðuna.",
    label: "Leita að viðburðum, stöðum og listamönnum",
    search: "Leita að viðburðum",
    home: "Fara á forsíðu",
    tonight: "Í kvöld",
  },
  en: {
    head: `Page not found · ${SITE_NAME}`,
    title: "Page not found",
    sub: "The link is out of date or mistyped. Try search or go to the front page.",
    label: "Search events, venues and artists",
    search: "Search events",
    home: "Go to the front page",
    tonight: "Tonight",
  },
};

/** The browser tab title for the 404 page, set through generateMetadata in both not-found files. */
export const notFoundTitle = (lang: Lang) => ({ absolute: forLang(lang, COPY).head });

/** The 404 poster for both not-found files: translated, with a search field and the way to tonight. Server markup, no client strings. */
export function NotFoundPoster({ lang }: { lang: Lang }) {
  const c = forLang(lang, COPY);
  return (
    <Container className="pt-16">
      <div className="print mx-auto max-w-md rounded-sm bg-ink p-8 text-paper" style={{ boxShadow: "var(--shadow-pin)" }}>
        <p className="eyebrow opacity-80">404</p>
        <h1 className="plakat mt-2 text-5xl" lang={lang}>{c.title}</h1>
        <p className="mt-4 opacity-85">{c.sub}</p>
        <form action={localize("/leit", lang)} role="search" className="mt-6 flex flex-col gap-3">
          <label htmlFor="nf-search" className="sr-only">
            {c.label}
          </label>
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
            <input id="nf-search" name="q" type="search" className="h-12 w-full rounded-sm border border-line-strong bg-paper pl-9 pr-3 text-sm text-ink placeholder:text-ink-3 focus:outline-none" />
          </div>
          <button type="submit" className={buttonClass("primary", "md")}>
            {c.search}
          </button>
        </form>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/" className={buttonClass("secondary", "md")}>
            {c.home}
          </Link>
          <Link href="/vidburdir?hvenaer=ikvold" className="inline-flex min-h-12 items-center px-2 text-sm font-semibold underline underline-offset-4">
            {c.tonight}
          </Link>
        </div>
      </div>
    </Container>
  );
}
