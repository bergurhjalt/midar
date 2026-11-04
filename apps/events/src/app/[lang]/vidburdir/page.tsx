import { List, Map as MapIcon } from "lucide-react";
import type { Metadata } from "next";
import { EventGrid } from "@/components/event-card";
import { FilterForm } from "@/components/filter-form";
import { Link } from "@/components/lang";
import { LazyMap, type MapPoint } from "@/components/map";
import { SearchForm } from "@/components/site-chrome";
import { ButtonLink, Chip, Container, EmptyState, PageTitle } from "@/components/ui";
import { parsePageParams, toPageParams, WHEN_KEYS, type EventFilters, type PageView } from "@/lib/filters";
import { plural } from "@/lib/format";
import { categoryName, eventTitle, toLang, type Lang } from "@/lib/i18n";
import { alternates } from "@/lib/seo";
import { formatWhen, type WhenKey } from "@/lib/time";
import { searchEvents, type EventSummary } from "@/server/data/events";
import { getCategoryBySlug, listCategories, listCities } from "@/server/data/places";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const COPY = {
  is: {
    when: { ikvold: "Í kvöld", amorgun: "Á morgun", helgin: "Um helgina", vikan: "Næstu 7 dagar", manudur: "Næsti mánuður" } as Record<WhenKey, string>,
    search: (q: string) => `Leit: „${q}“`,
    kids: "Fyrir börn",
    free: "Ókeypis viðburðir",
    fresh: "Nýtt í sölu",
    events: "Viðburðir",
    inCity: (c: string) => `í ${c}`,
    desc: (title: string) => `${title} á Íslandi. Síaðu eftir tíma, flokki, bæ og verði.`,
    count: (n: number, more: boolean, page: number) => `${more ? "Fleiri en " : ""}${n} ${plural(n, "viðburður", "viðburðir")}${page > 1 ? ` · síða ${page}` : ""}`,
    whenNav: "Hvenær",
    all: "Allt",
    view: "Sýn",
    list: "Listi",
    map: "Kort",
    results: "Niðurstöður",
    none: "Ekkert fannst",
    tryOther: "Prófaðu annað tímabil eða",
    clear: "hreinsaðu síurnar",
    pages: "Síður",
    prev: "Fyrri síða",
    next: "Næsta síða",
  },
  en: {
    when: { ikvold: "Tonight", amorgun: "Tomorrow", helgin: "This weekend", vikan: "Next 7 days", manudur: "Next month" } as Record<WhenKey, string>,
    search: (q: string) => `Search: “${q}”`,
    kids: "For kids",
    free: "Free events",
    fresh: "Just on sale",
    events: "Events",
    inCity: (c: string) => `in ${c}`,
    desc: (title: string) => `${title} in Iceland. Filter by date, category, town and price.`,
    count: (n: number, more: boolean, page: number) => `${more ? "More than " : ""}${n} ${n === 1 ? "event" : "events"}${page > 1 ? ` · page ${page}` : ""}`,
    whenNav: "When",
    all: "All",
    view: "View",
    list: "List",
    map: "Map",
    results: "Results",
    none: "Nothing found",
    tryOther: "Try another date range or",
    clear: "clear the filters",
    pages: "Pages",
    prev: "Previous page",
    next: "Next page",
  },
};

function titleFor(f: EventFilters, lang: Lang, category?: { slug: string; name: string } | null) {
  const c = COPY[lang];
  if (f.q) return c.search(f.q);
  const parts: string[] = [];
  if (f.kids) parts.push(c.kids);
  else if (category) parts.push(categoryName(category, lang));
  else if (f.free) parts.push(c.free);
  else if (f.newOnSale) parts.push(c.fresh);
  else parts.push(c.events);
  if (f.when) parts.push(lang === "is" ? c.when[f.when].toLowerCase() : c.when[f.when].toLowerCase());
  if (f.city) parts.push(c.inCity(f.city));
  return parts.join(" ");
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  const { filters } = parsePageParams(await searchParams);
  const category = filters.category ? await getCategoryBySlug(filters.category) : null;
  const title = titleFor(filters, lang, category);
  const noindex = Boolean(filters.q) || filters.page > 1 || Boolean(filters.from || filters.to);
  return {
    title,
    description: COPY[lang].desc(title),
    alternates: alternates("/vidburdir", lang),
    robots: noindex ? { index: false, follow: true } : undefined,
  };
}

/** One marker per venue, listing up to five of its events. */
function groupByVenue(items: EventSummary[], lang: Lang): MapPoint[] {
  const byVenue = new Map<string, MapPoint>();
  for (const e of items) {
    if (e.lat == null || e.lng == null || !e.venueSlug) continue;
    const line = `${eventTitle(e, lang)} · ${formatWhen(e.nextStart, undefined, lang)}`;
    const p = byVenue.get(e.venueSlug);
    if (p) {
      if (p.lines && p.lines.length < 5) p.lines.push(line);
    } else {
      byVenue.set(e.venueSlug, {
        id: e.venueSlug,
        lat: e.lat,
        lng: e.lng,
        title: e.venueName ?? "",
        lines: [line],
        href: lang === "en" ? `/en/stadir/${e.venueSlug}` : `/stadir/${e.venueSlug}`,
      });
    }
  }
  return [...byVenue.values()];
}

const viewLinkClass = "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium aria-[current=true]:bg-fg aria-[current=true]:text-bg";

export default async function EventsPage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const c = COPY[lang];
  const { filters, view } = parsePageParams(await searchParams);
  const [result, categories, cities, category] = await Promise.all([
    searchEvents(filters),
    listCategories(),
    listCities(),
    filters.category ? getCategoryBySlug(filters.category) : null,
  ]);
  const title = titleFor(filters, lang, category);

  const href = (patch: Partial<EventFilters> & { view?: PageView }) => `/vidburdir?${toPageParams({ ...filters, page: undefined, view, ...patch }).toString()}`;

  const n = result.items.length;
  const sub = n === 0 ? undefined : c.count(n, result.hasMore, filters.page);

  return (
    <Container>
      <PageTitle sub={sub}>{title}</PageTitle>
      <SearchForm lang={lang} defaultValue={filters.q} className="mb-4 max-w-xl md:hidden" />

      <nav aria-label={c.whenNav} className="rail -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        <Chip href={href({ when: undefined })} active={!filters.when}>
          {c.all}
        </Chip>
        {WHEN_KEYS.map((k) => (
          <Chip key={k} href={href({ when: k })} active={filters.when === k}>
            {c.when[k]}
          </Chip>
        ))}
      </nav>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <FilterForm filters={filters} view={view} categories={categories.map((x) => ({ slug: x.slug, name: categoryName(x, lang) }))} cities={cities.map((x) => x.city)} />
        <div role="group" aria-label={c.view} className="flex gap-1 rounded-full border border-border bg-surface p-1">
          <Link href={href({ view: "listi" })} aria-current={view === "listi" ? "true" : undefined} className={viewLinkClass}>
            <List aria-hidden className="size-4" /> {c.list}
          </Link>
          <Link href={href({ view: "kort" })} aria-current={view === "kort" ? "true" : undefined} className={viewLinkClass}>
            <MapIcon aria-hidden className="size-4" /> {c.map}
          </Link>
        </div>
      </div>

      {view === "kort" ? (
        <div className="mt-6 h-[60vh] min-h-80 overflow-hidden rounded-2xl border border-border">
          <LazyMap points={groupByVenue(result.items, lang)} className="h-full w-full" />
        </div>
      ) : null}

      <section className="mt-8" aria-labelledby="nidurstodur">
        {/* Cards use h3; this keeps the heading outline h1 → h2 → h3. */}
        <h2 id="nidurstodur" className="sr-only">
          {c.results}
        </h2>
        {n === 0 ? (
          <EmptyState title={c.none}>
            {c.tryOther}{" "}
            <Link href="/vidburdir" className="font-semibold text-accent hover:underline">
              {c.clear}
            </Link>
            .
          </EmptyState>
        ) : (
          <EventGrid events={result.items} lang={lang} priorityCount={4} />
        )}
      </section>

      {filters.page > 1 || result.hasMore ? (
        <nav aria-label={c.pages} className="mt-10 flex items-center justify-between">
          {filters.page > 1 ? (
            <ButtonLink variant="secondary" href={href({ page: filters.page - 1 })}>
              {c.prev}
            </ButtonLink>
          ) : (
            <span />
          )}
          {result.hasMore ? (
            <ButtonLink variant="secondary" href={href({ page: filters.page + 1 })}>
              {c.next}
            </ButtonLink>
          ) : null}
        </nav>
      ) : null}
    </Container>
  );
}
