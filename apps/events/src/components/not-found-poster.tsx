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
  de: { head: `Seite nicht gefunden · ${SITE_NAME}`, title: "Seite nicht gefunden", sub: "Der Link ist veraltet oder falsch geschrieben. Versuchen Sie die Suche oder gehen Sie zur Startseite.", label: "Veranstaltungen, Orte und Künstler suchen", search: "Veranstaltungen suchen", home: "Zur Startseite", tonight: "Heute Abend" },
  fr: { head: `Page introuvable · ${SITE_NAME}`, title: "Page introuvable", sub: "Le lien est périmé ou mal écrit. Essayez la recherche ou allez à l'accueil.", label: "Chercher des événements, des lieux et des artistes", search: "Chercher des événements", home: "Aller à l'accueil", tonight: "Ce soir" },
  es: { head: `Página no encontrada · ${SITE_NAME}`, title: "Página no encontrada", sub: "El enlace está caducado o mal escrito. Prueba la búsqueda o ve a la portada.", label: "Buscar eventos, lugares y artistas", search: "Buscar eventos", home: "Ir a la portada", tonight: "Esta noche" },
  it: { head: `Pagina non trovata · ${SITE_NAME}`, title: "Pagina non trovata", sub: "Il link è scaduto o scritto male. Prova la ricerca o vai alla home.", label: "Cerca eventi, luoghi e artisti", search: "Cerca eventi", home: "Vai alla home", tonight: "Stasera" },
  pl: { head: `Nie znaleziono strony · ${SITE_NAME}`, title: "Nie znaleziono strony", sub: "Link jest nieaktualny albo źle wpisany. Spróbuj wyszukiwania albo wróć na stronę główną.", label: "Szukaj wydarzeń, miejsc i artystów", search: "Szukaj wydarzeń", home: "Wróć na stronę główną", tonight: "Dziś wieczorem" },
  zh: { head: `找不到页面 · ${SITE_NAME}`, title: "找不到页面", sub: "链接已过期或写错了。试试搜索，或回到首页。", label: "搜索活动、场地和艺人", search: "搜索活动", home: "回到首页", tonight: "今晚" },
  ja: { head: `ページが見つかりません · ${SITE_NAME}`, title: "ページが見つかりません", sub: "リンクが古いか、入力が違います。検索するか、トップへ戻ってください。", label: "イベント、会場、アーティストを検索", search: "イベントを検索", home: "トップへ", tonight: "今夜" },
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
