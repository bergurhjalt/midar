import type { Metadata } from "next";
import { EventGrid } from "@/components/cards/event-card";
import { CategoryTile } from "@/components/tiles";
import { Link } from "@/components/lang";
import { SearchForm } from "@/components/site-chrome";
import { ChipRow } from "@/components/chip-row";
import { ButtonLink, Chip, Container, PageTitle } from "@/components/ui";
import { parsePageParams } from "@/lib/filters";
import { formatCount, plural, t, toLang, type Lang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { searchEvents } from "@/server/data/events";
import { listCategories } from "@/server/data/places";
import { suggestTerm } from "@/server/data/search";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const COPY = {
  is: {
    results: (n: number, q: string) => `${formatCount(n, "is")} ${plural(n, "niðurstaða", "niðurstöður")} fyrir „${q}“`,
    none: (q: string) => `Ekkert fannst fyrir „${q}“. Prófaðu annað orð eða skoðaðu flýtileiðirnar hér fyrir neðan.`,
    didYouMean: "Áttirðu við:",
    clear: "Hreinsa leit og skoða Í kvöld",
    all: "Sjá allar niðurstöður á Viðburðum",
    results_h: "Niðurstöður",
  },
  en: {
    results: (n: number, q: string) => `${formatCount(n, "en")} ${n === 1 ? "result" : "results"} for "${q}"`,
    none: (q: string) => `No results for "${q}". Try another word or use the shortcuts below.`,
    didYouMean: "Did you mean:",
    clear: "Clear search and see Tonight",
    all: "See all results in Events",
    results_h: "Results",
  },
} satisfies Record<Lang, unknown>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { title: lang === "en" ? "Search events, venues and artists in Iceland now" : "Leita að viðburðum, stöðum og listamönnum á miðar", description: lang === "en" ? "Search events, venues and artists in Iceland." : "Leitaðu að viðburðum, stöðum og listamönnum á Íslandi.", alternates: alternates("/leit", lang), openGraph: openGraph({ path: "/leit", lang }), robots: { index: false, follow: true } };
}

/** The search page behind the mobile tab: a big field, results for ?q= rendered on the server, shortcuts and the categories. */
export default async function SearchPage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const s = t(lang);
  const c = COPY[lang];
  const { filters } = parsePageParams(await searchParams);
  const q = filters.q;
  const now = new Date();
  const [categories, found] = await Promise.all([listCategories(), q ? searchEvents({ ...filters, q, limit: 24 }, now) : Promise.resolve(null)]);
  const suggestion = q && found && found.total === 0 ? await suggestTerm(q, now) : null;
  const quick = [
    { href: "/vidburdir?hvenaer=ikvold", label: s.tonight },
    { href: "/vidburdir?hvenaer=amorgun", label: s.tomorrow },
    { href: "/vidburdir?hvenaer=helgin", label: s.weekend },
    { href: "/fyrir-born", label: s.forKids },
    { href: "/vidburdir?igangi=1&tegund=exhibition,programme", label: s.rails.ongoing },
  ];
  return (
    <Container>
      <PageTitle>{s.nav.search}</PageTitle>
      <SearchForm lang={lang} action="/leit" id="leit-q" defaultValue={q} autoFocus={!q} className="max-w-xl" />
      {q && found ? (
        <section aria-labelledby="leit-results" className="mt-6">
          <h2 id="leit-results" className="sr-only">
            {c.results_h}
          </h2>
          <p aria-live="polite" className="text-sm text-ink-2">
            {found.total ? c.results(found.total, q) : c.none(q)}
          </p>
          {suggestion ? (
            <p className="mt-3 text-lg">
              {c.didYouMean}{" "}
              <Link href={`/leit?q=${encodeURIComponent(suggestion)}`} className="inline-flex min-h-12 items-center font-semibold underline underline-offset-4">
                {suggestion}
              </Link>
              ?
            </p>
          ) : null}
          {found.total ? (
            <>
              <div className="mt-4">
                <EventGrid events={found.items} lang={lang} priorityCount={2} now={now} />
              </div>
              {found.hasMore ? (
                <ButtonLink href={`/vidburdir?q=${encodeURIComponent(q)}`} variant="secondary" className="mt-6">
                  {c.all}
                </ButtonLink>
              ) : null}
            </>
          ) : (
            <ButtonLink href="/vidburdir?hvenaer=ikvold" variant="primary" className="mt-4">
              {c.clear}
            </ButtonLink>
          )}
        </section>
      ) : null}
      <ChipRow label={s.quickLinks}>
        {quick.map((x) => (
          <Chip key={x.href} href={x.href}>
            {x.label}
          </Chip>
        ))}
      </ChipRow>
      <h2 className="plakat mt-10 border-b-2 border-ink pb-2 text-2xl">{s.nav.categories}</h2>
      <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {categories.map((cat) => (
          <li key={cat.id}>
            <CategoryTile category={cat} lang={lang} sizes="(min-width: 1024px) 280px, (min-width: 640px) 33vw, 50vw" />
          </li>
        ))}
      </ul>
    </Container>
  );
}
