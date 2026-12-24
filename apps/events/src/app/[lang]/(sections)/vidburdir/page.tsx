import { List, Map as MapIcon } from "lucide-react";
import type { Metadata } from "next";
import { EventGrid } from "@/components/cards/event-card";
import { DateStrip } from "@/components/date-strip";
import { DayList } from "@/components/day-list";
import { EventRail } from "@/components/event-rail";
import { FilterBar } from "@/components/filters";
import { Link } from "@/components/lang";
import { LazyMap, type MapPoint } from "@/components/map";
import { SearchForm } from "@/components/site-chrome";
import { ButtonLink, Container, EmptyState, PageTitle } from "@/components/ui";
import { categoryDef } from "@/lib/categories";
import { parsePageParams, toPageParams, type EventFilters, type PageView } from "@/lib/filters";
import { categoryName, eventTitle, formatCount, t, toLang, type Lang } from "@/lib/i18n";
import { alternates, buildDescription, openGraph } from "@/lib/seo";
import { PAGE_SIZE, sliceDayGroups } from "@/lib/day-groups";
import { formatWhen, isoDay, startOfDay, type WhenKey } from "@/lib/time";
import { daysWithEvents, listByDay, listOngoing, searchEvents, type EventSummary } from "@/server/data/events";
import { getCategoryBySlug, listRegions } from "@/server/data/places";
import { forLang, say } from "@/lib/say";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const COPY = {
  is: {
    when: { idag: "Í dag", ikvold: "Í kvöld", amorgun: "Á morgun", helgin: "Um helgina", vikan: "Næstu 7 dagar", manudur: "Næsti mánuður" } as Record<WhenKey, string>,
    search: (q: string) => `Leit: „${q}“`,
    kids: "Fyrir börn",
    free: "Viðburðir án miðasölu",
    fresh: "Nýtt í sölu",
    events: "Dagskrá",
    inCity: (c: string) => `: ${c}`,
    desc: (title: string) => `${title}. Síaðu eftir degi, flokki, svæði og verði. Tímar, staðir og verð eins og skipuleggjendur birta þau.`,
    country: (title: string) => `${title} á Íslandi`,
    allTitle: "Dagskrá: allir viðburðir á Íslandi næstu daga",
    view: "Sýn",
    list: "Listi",
    map: "Kort",
    results: "Niðurstöður",
    none: "Ekkert fannst",
    tryOther: "Prófaðu annan dag eða",
    clear: "hreinsaðu síurnar",
    pages: "Síður",
    prev: "Fyrri síða",
    next: "Næsta síða",
    moreDays: "Fleiri dagar",
    showMore: "Sýna fleiri",
    shown: (n: number, total: number) => `Sýni ${n} af ${total}`,
    ongoingNote: "Sýningar og vikuleg dagskrá eru hér fyrir neðan, ekki í daglistanum.",
  },
  en: {
    when: { idag: "Today", ikvold: "Tonight", amorgun: "Tomorrow", helgin: "This weekend", vikan: "Next 7 days", manudur: "Next month" } as Record<WhenKey, string>,
    search: (q: string) => `Search: “${q}”`,
    kids: "For kids",
    free: "Events with no ticket sale",
    fresh: "Just on sale",
    events: "What's on",
    inCity: (c: string) => `in ${c}`,
    desc: (title: string) => `${title}. Filter by day, category, region and price. Times, venues and prices as the organisers publish them.`,
    country: (title: string) => `${title} in Iceland`,
    allTitle: "What's on: every event in Iceland in the coming days",
    view: "View",
    list: "List",
    map: "Map",
    results: "Results",
    none: "Nothing found",
    tryOther: "Try another day or",
    clear: "clear the filters",
    pages: "Pages",
    prev: "Previous page",
    next: "Next page",
    moreDays: "More days",
    showMore: "Show more",
    shown: (n: number, total: number) => `Showing ${n} of ${total}`,
    ongoingNote: "Exhibitions and weekly programmes are listed below, not in the day list.",
  },
};

function titleFor(f: EventFilters, lang: Lang, category?: { slug: string; name: string } | null) {
  const c = forLang(lang, COPY);
  if (f.q) return c.search(f.q);
  const parts: string[] = [];
  if (f.kids) parts.push(c.kids);
  else if (category) parts.push(categoryName(category, lang));
  else if (f.free) parts.push(c.free);
  else if (f.newOnSale) parts.push(c.fresh);
  else parts.push(c.events);
  if (f.when) parts.push(c.when[f.when].toLowerCase());
  const title = parts.join(" ");
  // Icelandic: a colon before the town, so the name needs no dative ("Dagskrá: Hafnarfjörður").
  return f.city ? `${title}${say(lang, "", " ")}${c.inCity(f.city)}` : title;
}

/** `?dagur=today` is a stable link target; resolve it to the actual day. */
function normalizeDay(raw: Record<string, string | string[] | undefined>, now: Date) {
  const d = Array.isArray(raw.dagur) ? raw.dagur[0] : raw.dagur;
  return d === "today" ? { ...raw, dagur: isoDay(startOfDay(now)) } : raw;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  const { filters } = parsePageParams(normalizeDay(await searchParams, new Date()));
  const category = filters.category ? await getCategoryBySlug(filters.category) : null;
  const c = forLang(lang, COPY);
  const base = titleFor(filters, lang, category);
  // The page heading stays short; the document title says where, so search results read on their own.
  const title = filters.q || filters.city ? base : base === c.events ? c.allTitle : c.country(base);
  const noindex = Boolean(filters.q) || filters.page > 1 || Boolean(filters.from || filters.to || filters.day);
  return {
    title,
    description: buildDescription([c.desc(title)]),
    alternates: alternates("/vidburdir", lang), openGraph: openGraph({ path: "/vidburdir", lang }),
    robots: noindex ? { index: false, follow: true } : undefined,
  };
}

/** One marker per venue, listing up to five of its events. */
function groupByVenue(items: EventSummary[], lang: Lang): MapPoint[] {
  const byVenue = new Map<string, MapPoint>();
  for (const e of items) {
    if (e.lat == null || e.lng == null || !e.venueSlug) continue;
    const line = `${eventTitle(e, lang)} · ${formatWhen(e.nextStart, undefined, lang, e.allDay)}`;
    const p = byVenue.get(e.venueSlug);
    if (p) {
      if (p.lines && p.lines.length < 5) p.lines.push(line);
    } else {
      byVenue.set(e.venueSlug, { id: e.venueSlug, lat: e.lat, lng: e.lng, title: e.venueName ?? "", lines: [line], href: lang === "en" ? `/en/stadir/${e.venueSlug}` : `/stadir/${e.venueSlug}` });
    }
  }
  return [...byVenue.values()];
}

const viewLinkClass = "inline-flex h-12 items-center gap-1.5 rounded-xs px-3 text-sm font-medium aria-[current=true]:bg-ink aria-[current=true]:text-paper";

export default async function EventsPage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const c = forLang(lang, COPY);
  const s = t(lang);
  const now = new Date();
  const { filters, view } = parsePageParams(normalizeDay(await searchParams, now));
  const ink = categoryDef(filters.category)?.ink;
  // The day list covers the selected day, or the next 7 days when no time is chosen. Searches,
  // sorts other than time, and explicit ranges use the flat paged list instead.
  const useDays = !filters.q && filters.sort === "dags" && !filters.from && !filters.to && filters.when !== "manudur" && view !== "kort" && !filters.newOnSale;
  const span = filters.day ? 1 : filters.when === "ikvold" ? 1 : filters.when === "amorgun" ? 1 : filters.when === "helgin" ? 4 : 7;
  const from = filters.day ? new Date(`${filters.day}T00:00:00Z`) : filters.when === "amorgun" ? new Date(startOfDay(now).getTime() + 86_400_000) : filters.when === "helgin" ? (() => {
    const dow = now.getUTCDay();
    const daysToFri = dow === 0 ? -2 : dow === 6 ? -1 : 5 - dow;
    return new Date(startOfDay(now).getTime() + Math.max(0, daysToFri) * 86_400_000);
  })() : startOfDay(now);

  const [dayResult, flat, regions, category, available, ongoing] = await Promise.all([
    useDays ? listByDay(filters, { from, days: span, perDay: filters.day || span === 1 ? 200 : 24, now }) : Promise.resolve(null),
    useDays ? Promise.resolve(null) : searchEvents(filters, now),
    listRegions(),
    filters.category ? getCategoryBySlug(filters.category) : null,
    daysWithEvents(filters, 14, now),
    useDays && !filters.kinds ? listOngoing({ category: filters.category, region: filters.region, free: filters.free, kids: filters.kids }, 10, now) : Promise.resolve([]),
  ]);
  const title = titleFor(filters, lang, category);
  const total = dayResult ? dayResult.total : flat!.total;
  const paged = dayResult ? sliceDayGroups(dayResult.groups, Math.max(1, filters.page) * PAGE_SIZE) : null;
  // The day the next step's first card sits in, so "Sýna fleiri" lands where the reader left off.
  const nextDay = (() => {
    if (!dayResult || !paged?.more) return null;
    let seen = 0;
    for (const group of dayResult.groups) {
      seen += group.items.length;
      if (seen > paged.shown) return group.day;
    }
    return null;
  })();
  const href = (patch: Partial<EventFilters> & { view?: PageView }) => `/vidburdir?${toPageParams({ ...filters, page: undefined, view, ...patch }).toString()}`;
  const hrefFor = (sel: { day?: string; when?: WhenKey }) => href({ day: sel.day, when: sel.when });

  return (
    <Container>
      <PageTitle sub={<span aria-live="polite">{total ? `${formatCount(total, lang)} ${lang === "en" ? (total === 1 ? "event" : "events") : total % 10 === 1 && total % 100 !== 11 ? "viðburður" : "viðburðir"}` : c.none}</span>} ink={ink} eyebrow={category ? categoryName(category, lang) : undefined}>
        {title}
      </PageTitle>
      <SearchForm lang={lang} defaultValue={filters.q} className="mb-4 max-w-xl md:hidden" />

      <DateStrip lang={lang} selectedDay={filters.day} selectedWhen={filters.when} hrefFor={hrefFor} available={available} now={now} />

      <div className="mt-4 flex items-center gap-3">
        <FilterBar filters={filters} regions={regions} view={view} className="min-w-0 flex-1" />
        <div role="group" aria-label={c.view} className="hidden shrink-0 gap-0.5 rounded-sm border border-line-strong bg-paper-2 p-0.5 sm:flex">
          <Link href={href({ view: "listi" })} aria-current={view === "listi" ? "true" : undefined} className={viewLinkClass}>
            <List aria-hidden className="size-4" /> {c.list}
          </Link>
          <Link href={href({ view: "kort" })} aria-current={view === "kort" ? "true" : undefined} className={viewLinkClass}>
            <MapIcon aria-hidden className="size-4" /> {c.map}
          </Link>
        </div>
      </div>

      {view === "kort" && flat ? (
        <div className="mt-6">
          <LazyMap points={groupByVenue(flat.items, lang)} frameClassName="h-[60vh] min-h-80" initiallyOpen />
        </div>
      ) : null}

      <section className="mt-8" aria-labelledby="nidurstodur">
        <h2 id="nidurstodur" className="sr-only">
          {c.results}
        </h2>
        {dayResult && paged ? (
          <>
            <DayList groups={paged.groups} lang={lang} ink={ink} now={now} dayHref={(day) => href({ day, when: undefined })} />
            {paged.more ? (
              <nav aria-label={c.pages} className="mt-10 flex flex-col items-center gap-2">
                <p className="text-sm text-ink-2">{c.shown(paged.shown, total)}</p>
                <ButtonLink variant="secondary" href={`${href({ page: filters.page + 1 })}${nextDay ? `#dagur-${nextDay}` : ""}`} rel="next">
                  {c.showMore}
                </ButtonLink>
              </nav>
            ) : null}
            {!paged.more && !filters.day && filters.when !== "ikvold" && filters.when !== "amorgun" ? (
              <div className="mt-10 flex justify-center">
                <ButtonLink variant="secondary" href={href({ when: "manudur", day: undefined })}>
                  {c.moreDays}
                </ButtonLink>
              </div>
            ) : null}
          </>
        ) : flat!.items.length === 0 ? (
          <EmptyState title={c.none}>
            {c.tryOther}{" "}
            <Link href="/vidburdir" className="font-semibold underline underline-offset-4">
              {c.clear}
            </Link>
            .
          </EmptyState>
        ) : (
          <EventGrid events={flat!.items} lang={lang} priorityCount={4} now={now} />
        )}
      </section>

      {flat && (filters.page > 1 || flat.hasMore) ? (
        <nav aria-label={c.pages} className="mt-10 flex items-center justify-between">
          {filters.page > 1 ? (
            <ButtonLink variant="secondary" href={href({ page: filters.page - 1 })}>
              {c.prev}
            </ButtonLink>
          ) : (
            <span />
          )}
          {flat.hasMore ? (
            <ButtonLink variant="secondary" href={href({ page: filters.page + 1 })}>
              {c.next}
            </ButtonLink>
          ) : null}
        </nav>
      ) : null}

      {ongoing.length ? <EventRail title={s.rails.alsoOngoing} href={href({ kinds: ["exhibition", "programme"] })} events={ongoing} lang={lang} ink="var(--cat-syningar)" eyebrow={c.ongoingNote} now={now} /> : null}
    </Container>
  );
}
