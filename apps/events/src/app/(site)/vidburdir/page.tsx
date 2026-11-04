import { List, Map as MapIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EventGrid } from "@/components/event-card";
import { FilterForm } from "@/components/filter-form";
import { LazyMap, type MapPoint } from "@/components/map";
import { SearchForm } from "@/components/site-chrome";
import { ButtonLink, Chip, Container, EmptyState, PageTitle } from "@/components/ui";
import { parsePageParams, toPageParams, WHEN_KEYS, type EventFilters, type PageView } from "@/lib/filters";
import { plural } from "@/lib/format";
import { formatWhen, type WhenKey } from "@/lib/time";
import { searchEvents, type EventSummary } from "@/server/data/events";
import { getCategoryBySlug, listCategories, listCities } from "@/server/data/places";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const WHEN_LABEL: Record<WhenKey, string> = {
  ikvold: "Í kvöld",
  amorgun: "Á morgun",
  helgin: "Um helgina",
  vikan: "Næstu 7 dagar",
  manudur: "Næsti mánuður",
};

function titleFor(f: EventFilters, categoryName?: string | null) {
  if (f.q) return `Leit: „${f.q}“`;
  const parts: string[] = [];
  if (f.kids) parts.push("Fyrir börn");
  else if (categoryName) parts.push(categoryName);
  else if (f.free) parts.push("Ókeypis viðburðir");
  else if (f.newOnSale) parts.push("Nýtt í sölu");
  else parts.push("Viðburðir");
  if (f.when) parts.push(WHEN_LABEL[f.when].toLowerCase());
  if (f.city) parts.push(`í ${f.city}`);
  return parts.join(" ");
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { filters } = parsePageParams(await searchParams);
  const category = filters.category ? await getCategoryBySlug(filters.category) : null;
  const title = titleFor(filters, category?.name);
  const noindex = Boolean(filters.q) || filters.page > 1 || Boolean(filters.from || filters.to);
  return {
    title,
    description: `${title} á Íslandi. Síaðu eftir tíma, flokki, bæ og verði.`,
    alternates: { canonical: "/vidburdir" },
    robots: noindex ? { index: false, follow: true } : undefined,
  };
}

/** One marker per venue, listing up to five of its events. */
function groupByVenue(items: EventSummary[]): MapPoint[] {
  const byVenue = new Map<string, MapPoint>();
  for (const e of items) {
    if (e.lat == null || e.lng == null || !e.venueSlug) continue;
    const line = `${e.title} · ${formatWhen(e.nextStart)}`;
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
        href: `/stadir/${e.venueSlug}`,
      });
    }
  }
  return [...byVenue.values()];
}

const viewLinkClass =
  "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium aria-[current=true]:bg-fg aria-[current=true]:text-bg";

export default async function EventsPage({ searchParams }: Props) {
  const { filters, view } = parsePageParams(await searchParams);
  const [result, categories, cities, category] = await Promise.all([
    searchEvents(filters),
    listCategories(),
    listCities(),
    filters.category ? getCategoryBySlug(filters.category) : null,
  ]);
  const title = titleFor(filters, category?.name);

  const href = (patch: Partial<EventFilters> & { view?: PageView }) =>
    `/vidburdir?${toPageParams({ ...filters, page: undefined, view, ...patch }).toString()}`;

  const n = result.items.length;
  const sub =
    n === 0
      ? undefined
      : `${result.hasMore ? "Fleiri en " : ""}${n} ${plural(n, "viðburður", "viðburðir")}${filters.page > 1 ? ` · síða ${filters.page}` : ""}`;

  return (
    <Container>
      <PageTitle sub={sub}>{title}</PageTitle>
      <SearchForm defaultValue={filters.q} className="mb-4 max-w-xl md:hidden" />

      <nav aria-label="Hvenær" className="rail -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        <Chip href={href({ when: undefined })} active={!filters.when}>
          Allt
        </Chip>
        {WHEN_KEYS.map((k) => (
          <Chip key={k} href={href({ when: k })} active={filters.when === k}>
            {WHEN_LABEL[k]}
          </Chip>
        ))}
      </nav>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <FilterForm filters={filters} view={view} categories={categories} cities={cities.map((c) => c.city)} />
        <div role="group" aria-label="Sýn" className="flex gap-1 rounded-full border border-border bg-surface p-1">
          <Link href={href({ view: "listi" })} aria-current={view === "listi" ? "true" : undefined} className={viewLinkClass}>
            <List aria-hidden className="size-4" /> Listi
          </Link>
          <Link href={href({ view: "kort" })} aria-current={view === "kort" ? "true" : undefined} className={viewLinkClass}>
            <MapIcon aria-hidden className="size-4" /> Kort
          </Link>
        </div>
      </div>

      {view === "kort" ? (
        <div className="mt-6 h-[60vh] min-h-80 overflow-hidden rounded-2xl border border-border">
          <LazyMap points={groupByVenue(result.items)} className="h-full w-full" />
        </div>
      ) : null}

      <section className="mt-8" aria-labelledby="nidurstodur">
        {/* Cards use h3; this keeps the heading outline h1 → h2 → h3. */}
        <h2 id="nidurstodur" className="sr-only">
          Niðurstöður
        </h2>
        {n === 0 ? (
          <EmptyState title="Ekkert fannst">
            Prófaðu annað tímabil eða{" "}
            <Link href="/vidburdir" className="font-semibold text-accent hover:underline">
              hreinsaðu síurnar
            </Link>
            .
          </EmptyState>
        ) : (
          <EventGrid events={result.items} priorityCount={4} />
        )}
      </section>

      {filters.page > 1 || result.hasMore ? (
        <nav aria-label="Síður" className="mt-10 flex items-center justify-between">
          {filters.page > 1 ? (
            <ButtonLink variant="secondary" href={href({ page: filters.page - 1 })}>
              Fyrri síða
            </ButtonLink>
          ) : (
            <span />
          )}
          {result.hasMore ? (
            <ButtonLink variant="secondary" href={href({ page: filters.page + 1 })}>
              Næsta síða
            </ButtonLink>
          ) : null}
        </nav>
      ) : null}
    </Container>
  );
}
