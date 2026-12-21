import type { Metadata } from "next";
import { List, Map as MapIcon } from "lucide-react";
import { EventGrid } from "@/components/cards/event-card";
import { EventRail } from "@/components/event-rail";
import { JsonLd } from "@/components/json-ld";
import { FilterBar } from "@/components/filters";
import { Link } from "@/components/lang";
import { LazyMap, type MapPoint } from "@/components/map";
import { SearchForm } from "@/components/site-chrome";
import { Container, EmptyState, SectionHeader } from "@/components/ui";
import { CATEGORIES, categoryLabel, inkFor } from "@/lib/categories";
import { parsePageParams, toPageParams, type EventFilters, type PageView } from "@/lib/filters";
import { applyIntent, parseIntent } from "@/lib/intent";
import { eventTitle, formatCount, t, toLang, type Lang } from "@/lib/i18n";
import { alternates } from "@/lib/seo";
import { absoluteUrl, SITE_NAME } from "@/lib/site";
import { localize } from "@/lib/i18n";
import { formatWhen, type WhenKey } from "@/lib/time";
import { listEvents, searchEvents, type EventSummary } from "@/server/data/events";
import { listRegions } from "@/server/data/places";

// The clock moves "today" and "tonight", so refresh every 5 minutes. Filtered views read search params.
export const revalidate = 300;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const WHEN: WhenKey[] = ["idag", "ikvold", "helgin"];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  const s = t(lang);
  return {
    title: lang === "en" ? "What's on today" : "Í dag",
    description: s.heroSub,
    alternates: alternates("/", lang),
  };
}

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

export default async function HomePage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const s = t(lang);
  const raw = await searchParams;
  const parsed = parsePageParams(raw);
  const intent = parsed.filters.q ? parseIntent(parsed.filters.q) : null;
  const intentWhen = intent?.when && WHEN.includes(intent.when) ? intent.when : undefined;
  const when: WhenKey = parsed.filters.when && WHEN.includes(parsed.filters.when) ? parsed.filters.when : (intentWhen ?? "idag");
  const filters: EventFilters = {
    ...(intent ? applyIntent(parsed.filters, intent) : parsed.filters),
    when,
    sort: parsed.filters.sort === "dags" && !raw.rodun ? "mikilvaegt" : parsed.filters.sort,
    limit: 48,
    page: 1,
  };
  // A dinner phrase must not fall through to unrelated events.
  const dinner = Boolean(intent?.dinner);
  const now = new Date();
  const [result, regions, films, ongoing] = await Promise.all([
    dinner ? Promise.resolve({ items: [], total: 0, hasMore: false, page: 1 }) : searchEvents(filters, now),
    listRegions(lang, now),
    listEvents({ kinds: ["film"], when: "idag", sort: "mikilvaegt" }, 8),
    listEvents({ kinds: ["exhibition", "programme"], when: "vikan", sort: "mikilvaegt" }, 8),
  ]);

  const href = (patch: Partial<EventFilters> & { view?: PageView }) => {
    const q = toPageParams({ ...filters, q: parsed.filters.q, page: undefined, view: parsed.view, ...patch }).toString();
    return q ? `/?${q}` : "/";
  };
  const label = when === "ikvold" ? s.tonight : when === "helgin" ? s.weekend : s.today;
  const viewClass = "inline-flex h-12 items-center gap-1.5 rounded-sm px-3 text-sm font-semibold aria-[current=true]:bg-ink aria-[current=true]:text-paper";

  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: absoluteUrl(localize("/", lang)), inLanguage: lang }} />
      <section className="border-b border-line" aria-labelledby="hero-title">
        <Container className="pt-8 pb-6 sm:pt-12">
          <p className="eyebrow text-ink-2">{dinner ? s.dinnerSoon : s.homeCount(formatCount(result.total, lang), label.toLowerCase())}</p>
          <h1 id="hero-title" className="plakat mt-1 text-hero">
            {s.heroTitle}{" "}
            <span className="font-serif font-normal normal-case italic tracking-normal text-red-text" style={{ fontStretch: "100%" }}>
              {label.toLowerCase()}
            </span>
          </h1>
          <p className="mt-3 max-w-xl text-ink-2">{s.heroSub}</p>
          <SearchForm lang={lang} action="/" defaultValue={parsed.filters.q} placeholder={s.homeSearch} className="mt-5 max-w-xl" />
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/deit" className="inline-flex h-12 items-center rounded-sm bg-ink px-5 font-semibold text-paper">
              {lang === "en" ? "Date ideas" : "Deit og hugmyndir"}
            </Link>
            <Link href="/deit?hvenaer=ikvold&vibe=matur" className="inline-flex h-12 items-center rounded-sm bg-red px-5 font-semibold text-red-ink">
              {lang === "en" ? "Book a table tonight" : "Bóka borð í kvöld"}
            </Link>
          </div>
          {intent && parsed.filters.q ? (
            <p className="mt-2 text-sm text-ink-2">
              {lang === "en" ? "Understood as" : "Skilið sem"}: {[intent.when === "ikvold" ? s.tonight : intent.when === "helgin" ? s.weekend : intent.when === "idag" ? s.today : null, intent.postal, intent.category ? categoryLabel(CATEGORIES.find((c) => c.slug === intent.category) ?? CATEGORIES[0]!, lang) : null, intent.kids ? s.forKids : null].filter(Boolean).join(" · ") || parsed.filters.q}
            </p>
          ) : null}
          <div role="tablist" aria-label={s.dateStrip.label} className="mt-5 flex gap-2">
            {WHEN.map((key) => {
              const text = key === "ikvold" ? s.tonight : key === "helgin" ? s.weekend : s.today;
              const active = when === key;
              return (
                <Link
                  key={key}
                  href={href({ when: key, day: undefined })}
                  role="tab"
                  aria-selected={active}
                  className={`inline-flex h-12 min-w-24 items-center justify-center rounded-sm border px-4 text-sm font-semibold ${active ? "border-ink bg-ink text-paper" : "border-line-strong bg-paper-2 text-ink"}`}
                >
                  {text}
                </Link>
              );
            })}
          </div>
        </Container>
      </section>

      <Container>
        <nav aria-label={s.categoryBar} className="rail -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <Link
            href={href({ category: undefined })}
            aria-current={!filters.category ? "true" : undefined}
            className={`inline-flex h-12 shrink-0 items-center rounded-sm border px-3 text-sm font-semibold ${!filters.category ? "border-ink bg-ink text-paper" : "border-line-strong bg-paper-2"}`}
          >
            {s.all}
          </Link>
          {CATEGORIES.filter((c) => c.inBar).map((c) => {
            const active = filters.category === c.slug;
            return (
              <Link
                key={c.slug}
                href={href({ category: active ? undefined : c.slug })}
                aria-current={active ? "true" : undefined}
                className={`inline-flex h-12 shrink-0 items-center rounded-sm border px-3 text-sm font-semibold ${active ? "border-transparent text-white" : "border-line-strong bg-paper-2"}`}
                style={active ? { background: c.ink, color: c.onInk === "dark" ? "var(--ink)" : "white" } : undefined}
              >
                {categoryLabel(c, lang)}
              </Link>
            );
          })}
        </nav>

        <div className="mt-4 flex items-center gap-3">
          <FilterBar filters={filters} basePath="/" regions={regions} view={parsed.view} className="min-w-0 flex-1" />
          <div role="group" aria-label={s.map} className="hidden shrink-0 gap-0.5 rounded-sm border border-line-strong bg-paper-2 p-0.5 sm:flex">
            <Link href={href({ view: "listi" })} aria-current={parsed.view === "listi" ? "true" : undefined} className={viewClass}>
              <List aria-hidden className="size-4" /> {s.list}
            </Link>
            <Link href={href({ view: "kort" })} aria-current={parsed.view === "kort" ? "true" : undefined} className={viewClass}>
              <MapIcon aria-hidden className="size-4" /> {s.map}
            </Link>
          </div>
        </div>
        <p className="mt-3 sm:hidden">
          <Link href={href({ view: parsed.view === "kort" ? "listi" : "kort" })} className="inline-flex h-12 items-center text-sm font-semibold underline underline-offset-4">
            {parsed.view === "kort" ? s.list : s.map}
          </Link>
        </p>

        {parsed.view === "kort" && !dinner ? (
          <div className="mt-6 h-[60vh] min-h-80 overflow-hidden rounded-md border border-line">
            <LazyMap points={groupByVenue(result.items, lang)} className="h-full w-full" />
          </div>
        ) : null}

        <section className="mt-8" aria-labelledby="i-dag">
          <SectionHeader id="i-dag" title={label} href={`/vidburdir?hvenaer=${when}`} linkLabel={s.seeAll} />
          {dinner ? (
            <EmptyState title={s.dinnerSoon}>
              <Link href="/matur-og-drykkur" className="font-semibold underline underline-offset-4">
                {lang === "en" ? "Food and drink" : "Matur og drykkur"}
              </Link>
            </EmptyState>
          ) : result.items.length === 0 ? (
            <EmptyState title={when === "ikvold" ? s.nothingTonight : s.nothingToday}>
              <Link href="/vidburdir?hvenaer=amorgun" className="font-semibold underline underline-offset-4">
                {s.seeTomorrow}
              </Link>
            </EmptyState>
          ) : (
            <EventGrid events={result.items} lang={lang} now={now} priorityCount={4} />
          )}
        </section>

        <EventRail title={s.rails.cinema} href="/bio" events={films} lang={lang} ink={inkFor("kvikmyndir")} now={now} />
        <EventRail title={s.rails.ongoing} href="/vidburdir?igangi=1&tegund=exhibition,programme" events={ongoing} lang={lang} ink={inkFor("syningar")} now={now} />
      </Container>
    </>
  );
}
