import type { Metadata } from "next";
import { PlanTitle } from "@/components/plan-title";
import { Suspense, cache } from "react";
import { List, Map as MapIcon } from "lucide-react";
import { BookingButton } from "@/components/booking-button";
import { ScrollFade } from "@/components/scroll-fade";
import { SegmentedTabs } from "@/components/segmented-tabs";
import { GeneratedPoster } from "@/components/cards/generated-poster";
import { BleedCard, CompactRow, HomeRail, PosterTile, restaurantPicture, statedPrice } from "@/components/home-board";
import { DoColumns } from "@/components/home-tabs";
import { JsonLd } from "@/components/json-ld";
import { FilterBar } from "@/components/filters";
import { Link } from "@/components/lang";
import { LazyMap, type MapPoint } from "@/components/map";
import { SearchForm } from "@/components/site-chrome";
import { StoredImage } from "@/components/cards/stored-image";
import { Container, EmptyState } from "@/components/ui";
import { bookingAction } from "@/lib/booking";
import { CATEGORIES, categoryLabel } from "@/lib/categories";
import { walkLabel, type EveningPlan } from "@/lib/date-plan";
import { imgAttrs, markSharedPictures, pictureCredit } from "@/lib/images";
import { ImageCredit } from "@/components/cards/image-credit";
import { parsePageParams, toPageParams, type EventFilters, type PageView } from "@/lib/filters";
import { groupListings, groupWorks, isStage, workKey } from "@/lib/group-listings";
import { applyIntent, parseIntent } from "@/lib/intent";
import { eventTitle, t, toLang, type Lang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { absoluteUrl, SITE_NAME } from "@/lib/site";
import { localize } from "@/lib/i18n";
import { placeName } from "@/lib/place-name";
import { committedRestaurant } from "@/lib/image-manifest";
import { cuisineLabel, restaurantSnapshot } from "@/lib/restaurants";
import { placeHomeItems } from "@/lib/tonight";
import { formatTime, formatWeekdayDate, type WhenKey } from "@/lib/time";
import { loadHomeBoardData } from "@/server/home-board";
import { loadWeatherSnapshot, type WeatherSnapshot } from "@/server/weather";

const cachedWeather = cache(loadWeatherSnapshot);
import { WeatherBlock } from "@/components/weather-block";
import { orderByMood, settingOf, warmUpPlaces } from "@/lib/weather";
import type { EventSummary } from "@/server/data/events";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const WHEN: WhenKey[] = ["idag", "ikvold", "helgin"];
const HERO_SIZES = "(min-width: 1440px) 720px, (min-width: 1024px) calc(100vw - 64px), (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: lang === "en" ? "What's on in Iceland today, tonight and this weekend" : "Viðburðir á Íslandi í dag, í kvöld og um helgina",
    description:
      lang === "en"
        ? "Concerts, theatre, comedy, cinema and sport in Iceland today, tonight and this weekend. Times, venues and prices as the organisers publish them."
        : "Tónleikar, leikhús, uppistand, bíó og íþróttir á Íslandi í dag, í kvöld og um helgina. Tímar, staðir og verð eins og skipuleggjendur birta þau.",
    alternates: alternates("/", lang), openGraph: openGraph({ path: "/", lang }),
  };
}

function groupByVenue(items: EventSummary[], lang: Lang): MapPoint[] {
  const byVenue = new Map<string, MapPoint>();
  for (const e of items) {
    if (e.lat == null || e.lng == null || !e.venueSlug) continue;
    const line = e.allDay ? eventTitle(e, lang) : `${eventTitle(e, lang)} · ${formatTime(e.nextStart, lang)}`;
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

function hasOwnPicture(event: EventSummary): boolean {
  return Boolean(event.picture && !event.picture.fromVenue);
}

function pickMosaic(items: EventSummary[]): EventSummary[] {
  const show = (e: EventSummary) => (["tonlist", "leikhus", "uppistand", "naeturlif"].includes(e.categorySlug ?? "") ? 1 : 0);
  return [...groupWorks(items)].filter(hasOwnPicture).sort((a, b) => show(b) - show(a) || b.importance - a.importance).slice(0, 5);
}

export default async function HomePage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const en = lang === "en";
  const s = t(lang);
  const raw = await searchParams;
  const parsed = parsePageParams(raw);
  const intent = parsed.filters.q ? parseIntent(parsed.filters.q) : null;
  const intentWhen = intent?.when && WHEN.includes(intent.when) ? intent.when : undefined;
  const explicitWhen: WhenKey | undefined = parsed.filters.when && WHEN.includes(parsed.filters.when) ? parsed.filters.when : intentWhen;
  const filters: EventFilters = {
    ...(intent ? applyIntent(parsed.filters, intent) : parsed.filters),
    when: explicitWhen ?? "idag",
    sort: parsed.filters.sort === "dags" && !raw.rodun ? "mikilvaegt" : parsed.filters.sort,
    limit: 24,
    page: 1,
  };
  const dinner = Boolean(intent?.dinner);
  const clockRaw = Array.isArray(raw.nu) ? raw.nu[0] : raw.nu;
  const parsedClock = clockRaw && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(clockRaw) ? new Date(clockRaw) : null;
  const now = parsedClock && !Number.isNaN(parsedClock.getTime()) ? parsedClock : new Date();
  const area = filters.city || "Reykjavík";
  const weatherArea = filters.city || (filters.region ? null : "Reykjavík");
  const shared = { q: filters.q, region: filters.region, city: filters.city, postal: filters.postal, price: filters.price, kids: filters.kids, age: filters.age, accessible: filters.accessible };
  const weatherInput = {
    lang,
    area: weatherArea,
    region: filters.region,
    now,
    fixture: raw.vedur,
  };
  const { rawToday, regions, rawTonight, rawTomorrow, rawWeekend, rawMusic, rawFilms, rawKids, rawTheatre, rawComedy, plansTonight, plansWeekend } = await loadHomeBoardData({
    lang,
    shared,
    dinner,
    area,
    now,
    frozenClock: Boolean(parsedClock && !Number.isNaN(parsedClock.getTime())),
  });
  // One picture on two different events (a hall's photo on each of its events) is the venue's, not either event's: those cards get the poster.
  const marked = new Map(markSharedPictures([...new Map([rawToday, rawTonight, rawTomorrow, rawWeekend, rawMusic, rawFilms, rawKids, rawTheatre, rawComedy].flat().map((e) => [e.id, e])).values()], (e) => workKey(e.title)).map((e) => [e.id, e]));
  const fix = (list: EventSummary[]) => list.map((e) => marked.get(e.id) ?? e);
  const [today, tonightRaw, tomorrow, weekend, music, films, kids, theatre, comedy] = [rawToday, rawTonight, rawTomorrow, rawWeekend, rawMusic, rawFilms, rawKids, rawTheatre, rawComedy].map(fix) as [EventSummary[], EventSummary[], EventSummary[], EventSummary[], EventSummary[], EventSummary[], EventSummary[], EventSummary[], EventSummary[]];
  const tonight = tonightRaw;
  const plans = plansTonight.length ? plansTonight : plansWeekend;
  const countFor = (key: WhenKey) => (key === "ikvold" ? tonight : key === "helgin" ? weekend : today).length;
  const when: WhenKey = explicitWhen ?? (WHEN.find((key) => countFor(key) > 0) ?? "idag");
  filters.when = when;
  const featured = when === "ikvold" ? tonight : when === "helgin" ? weekend : today;
  const stage = [...theatre, ...comedy].filter(isStage).sort((a, b) => a.nextStart.getTime() - b.nextStart.getTime());
  const placed = placeHomeItems({
    keyOf: (event) => workKey(event.title),
    tonight: groupListings(tonight),
    tomorrow: groupWorks(tomorrow),
    weekend: groupWorks(weekend),
    mosaic: pickMosaic(when === "ikvold" ? tonight : featured),
    rails: [groupWorks(music), groupWorks(films), groupWorks(kids), groupWorks(stage)].map((rail) => rail.filter(hasOwnPicture)),
  });
  // One layout for every width (no hidden phone copy): the columns are tabs under 820 px and side by side above.
  const layout = placed.wide;
  const mosaic = layout.mosaic;
  const [hero, ...rest] = mosaic;
  // The hero picture is the LCP element. A real head preload starts it before the card markup arrives.
  const heroPicture = hero?.picture && !hero.picture.fromVenue ? hero.picture : null;
  const heroAttrs = heroPicture
    ? imgAttrs({ ...heroPicture, variants: heroPicture.variants.filter((variant) => variant.url.endsWith(".webp")).length ? heroPicture.variants.filter((variant) => variant.url.endsWith(".webp")) : heroPicture.variants }, 480)
    : null;
  const columns = [
    { key: "ikvold", title: en ? "Tonight" : "Í kvöld", href: "/vidburdir?hvenaer=ikvold", items: layout.tonight },
    { key: "amorgun", title: en ? "Tomorrow" : "Á morgun", href: "/vidburdir?hvenaer=amorgun", items: layout.tomorrow },
    { key: "helgin", title: en ? "This weekend" : "Um helgina", href: "/vidburdir?hvenaer=helgin", items: layout.weekend },
  ];
  const rails = layout.rails.map((rail) => (rail.length >= 3 ? rail : []));
  const musicRail = rails[0] ?? [];
  const filmRail = rails[1] ?? [];
  const kidsRail = rails[2] ?? [];
  const stageRail = rails[3] ?? [];
  const bookable = (place: (typeof restaurantSnapshot.places)[number]) => {
    const book = bookingAction(place);
    return (place.bookingProvider === "dineout" || place.bookingProvider === "noona") && book?.kind === "book" && restaurantPicture(place.image ?? committedRestaurant(place.id), place.name);
  };
  const localTables = restaurantSnapshot.places.filter((place) => bookable(place) && placeName(place.city) === placeName(area));
  const tables = (localTables.length >= 3 ? localTables : restaurantSnapshot.places.filter((place) => bookable(place))).slice(0, 12);

  const href = (patch: Partial<EventFilters> & { view?: PageView }) => {
    const q = toPageParams({ ...filters, q: parsed.filters.q, page: undefined, view: parsed.view, ...patch }).toString();
    return q ? `/?${q}` : "/";
  };
  const viewClass = "inline-flex size-12 items-center justify-center rounded-[12px] aria-[current=true]:bg-ink aria-[current=true]:text-paper";
  const viewToggle = (
    <div role="group" aria-label={s.map} className="flex gap-2">
      <Link href={href({ view: "listi" })} aria-current={parsed.view === "listi" ? "true" : undefined} className={viewClass} aria-label={s.list}>
        <List aria-hidden className="size-4" />
      </Link>
      <Link href={href({ view: "kort" })} aria-current={parsed.view === "kort" ? "true" : undefined} className={viewClass} aria-label={s.map}>
        <MapIcon aria-hidden className="size-4" />
      </Link>
    </div>
  );
  const bySlug = new Map<string, EventSummary>();
  for (const event of [...featured, ...today, ...tonight, ...tomorrow, ...weekend, ...music, ...films, ...kids, ...theatre, ...comedy]) bySlug.set(event.slug, event);

  // Each part of the home is its own Suspense boundary. Nothing inside suspends (the data is awaited
  // above), so the HTML streams inline and visible; the boundaries only matter at hydration: a
  // mismatch re-renders that part on the client instead of the whole page (and with it the hero picture).
  return (
    <>
      {heroAttrs ? <link rel="preload" as="image" href={heroAttrs.src} imageSrcSet={heroAttrs.srcSet} imageSizes={HERO_SIZES} fetchPriority="high" /> : null}
      {/* Marks the home for CSS: the header search hides itself here (globals.css), decided on the server. */}
      <span data-home hidden />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: absoluteUrl(localize("/", lang)), inLanguage: lang }} />
      <Suspense fallback={null}>
      <Container className="pt-3 pb-2">
        <div className="flex flex-col gap-3 min-[1440px]:flex-row min-[1440px]:items-center">
          <div className="flex items-center justify-between gap-2">
            <h1 id="hero-title" className="shrink-0 font-serif text-sm italic leading-none text-ink">
              {formatWeekdayDate(now, lang)} · {area}
            </h1>
            {viewToggle}
          </div>
          <SearchForm lang={lang} action="/" id="home-search" defaultValue={parsed.filters.q} placeholder={s.homeSearch} className="min-w-0 min-[1440px]:order-2 min-[1440px]:flex-1" />
          <SegmentedTabs
            label={s.dateStrip.label}
            className="w-full min-[1440px]:w-auto"
            tabs={WHEN.map((key) => ({
              href: href({ when: key, day: undefined }),
              text: key === "ikvold" ? s.tonight : key === "helgin" ? (en ? "Weekend" : s.weekend) : s.today,
              active: when === key,
            }))}
          />
          <div className="flex items-center gap-2">
            <FilterBar filters={filters} basePath="/" regions={regions} view={parsed.view} sheetOnly />
          </div>
        </div>
        {intent && parsed.filters.q ? (
          <p className="mt-2 text-sm text-ink-2">
            {en ? "Understood as" : "Skilið sem"}: {[intent.when === "ikvold" ? s.tonight : intent.when === "helgin" ? s.weekend : intent.when === "idag" ? s.today : null, intent.postal, intent.category ? categoryLabel(CATEGORIES.find((c) => c.slug === intent.category) ?? CATEGORIES[0]!, lang) : null, intent.kids ? s.forKids : null].filter(Boolean).join(" · ") || parsed.filters.q}
          </p>
        ) : null}
      </Container>
      </Suspense>

      <p className="sr-only" aria-live="polite">
        {parsed.filters.q || filters.region || filters.price || filters.kids ? (en ? `${featured.length} events` : `${featured.length} viðburðir`) : ""}
      </p>
      <Suspense fallback={null}>
      <Container>
        {parsed.view === "kort" && !dinner ? (
          <div className="mt-4">
            <LazyMap points={groupByVenue(featured, lang)} frameClassName="h-[60vh] min-h-80" initiallyOpen />
          </div>
        ) : hero ? (
          <div className="mt-2 flex flex-col gap-2 min-[1440px]:grid min-[1440px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <BleedCard event={hero} lang={lang} now={now} priority large heading="h2" sizes={HERO_SIZES} className="aspect-[4/3] min-[820px]:aspect-[16/9] min-[1440px]:aspect-auto min-[1440px]:h-full min-[1440px]:min-h-[440px]" />
            {rest.length ? (
              <div className="min-[1440px]:h-full">
                {/* One list for every width (unique heading ids): a swipe row under 820 px, two cards at 820, a 2 × 2 grid from 1440. */}
                <ScrollFade frameClassName="min-[1440px]:h-full" className="snap-x snap-mandatory overflow-x-auto min-[820px]:overflow-visible min-[1440px]:h-full">
                  <ul className="flex gap-2 min-[820px]:grid min-[820px]:grid-cols-2 min-[1440px]:h-full min-[1440px]:grid-rows-2">
                    {rest.map((event, i) => (
                      <li key={event.id} className={i < 2 ? "w-[72vw] shrink-0 snap-start min-[820px]:w-auto min-[1440px]:min-h-0" : "w-[72vw] shrink-0 snap-start min-[820px]:hidden min-[1440px]:block min-[1440px]:w-auto min-[1440px]:min-h-0"}>
                        <BleedCard event={event} lang={lang} now={now} heading="h2" sizes="(min-width: 1440px) 240px, (min-width: 820px) calc(50vw - 32px), 72vw" className="aspect-[4/3] min-[820px]:aspect-[16/10] min-[1440px]:aspect-auto min-[1440px]:h-full min-[1440px]:min-h-[200px]" />
                      </li>
                    ))}
                  </ul>
                </ScrollFade>
              </div>
            ) : null}
          </div>
        ) : (
          <EmptyState title={dinner ? s.dinnerSoon : when === "ikvold" ? s.nothingTonight : s.nothingToday}>
            <Link href={dinner ? "/matur-og-drykkur" : "/vidburdir?hvenaer=amorgun"} className="font-semibold underline underline-offset-4">
              {dinner ? (en ? "Food and drink" : "Matur og drykkur") : s.seeTomorrow}
            </Link>
          </EmptyState>
        )}
        <Suspense fallback={<div className="mt-3 min-h-16" aria-hidden />}>
          <HomeWeather weatherInput={weatherInput} events={rawTonight} lang={lang} />
        </Suspense>
        {plans.length && parsed.view !== "kort" ? (
          <Link href="/hugmyndir" className="group mt-4 flex min-h-16 items-center justify-between gap-4 rounded-[16px] border border-line bg-paper-2 px-4 py-3 hover:bg-paper-3">
            <span className="min-w-0">
              <span className="display block break-words text-lg leading-snug">{en ? "Ideas for tonight" : "Hugmyndir fyrir kvöldið"}</span>
              <span className="block text-sm text-ink-2">{en ? "Three evenings from published restaurants and events." : "Þrjú kvöld úr birtum veitingastöðum og viðburðum."}</span>
            </span>
            <span aria-hidden className="shrink-0 text-xl">→</span>
          </Link>
        ) : null}
      </Container>
      </Suspense>

      <Suspense fallback={null}>
      <Container>
        {columns.length ? (
          <section className="mt-10" aria-labelledby="haegt-ad-gera">
            <h2 id="haegt-ad-gera" className="plakat mb-4 text-2xl sm:text-3xl">
              {en ? "What you can do" : "Hvað er hægt að gera"}
            </h2>
            <DoColumns labels={columns.map((col) => col.title)} label={en ? "When" : "Hvenær"}>
              {columns.map((col) => (
                <div key={col.key}>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-2">{col.title}</h3>
                  {col.key === "ikvold" && tonight.length === 0 ? (
                    <p className="mb-2 text-sm text-ink-2">
                      {en ? "Nothing left tonight. " : "Ekkert eftir í kvöld. "}
                      <Link href="/bio" className="inline-flex h-12 items-center font-semibold underline">{en ? "Cinema" : "Bíó"}</Link>
                      {" · "}
                      <Link href="/matur-og-drykkur" className="inline-flex h-12 items-center font-semibold underline">{en ? "Book a table" : "Bóka borð"}</Link>
                    </p>
                  ) : null}
                  {col.key === "ikvold" ? (
                    <Suspense fallback={<TonightRows items={col.items} lang={lang} now={now} />}>
                      <TonightOrdered items={col.items} weatherInput={weatherInput} lang={lang} now={now} />
                    </Suspense>
                  ) : (
                    <ol>
                      {col.items.map((event) => (
                        <li key={event.id}>
                          <CompactRow event={event} lang={lang} now={now} />
                        </li>
                      ))}
                    </ol>
                  )}
                  <Link href={col.href} className="mt-2 inline-flex h-12 items-center text-sm font-semibold">
                    {s.seeAll} →
                  </Link>
                </div>
              ))}
            </DoColumns>
          </section>
        ) : null}

        {musicRail.length ? (
          <HomeRail title={en ? "Concerts" : "Tónleikar"} href="/tonlist" label="rail-tonleikar" seeAll={s.seeAll} lang={lang}>
            {musicRail.slice(0, 12).map((event) => (
              <li key={event.id} className="w-[240px] shrink-0 snap-start sm:w-[280px]">
                <BleedCard event={event} lang={lang} now={now} sizes="(min-width: 640px) 280px, 240px" rail />
              </li>
            ))}
          </HomeRail>
        ) : null}

        {filmRail.length ? (
          <HomeRail title={en ? "At the cinema" : "Í bíó"} href="/bio" label="rail-bio" seeAll={s.seeAll} lang={lang}>
            {filmRail.slice(0, 12).map((event) => (
              <PosterTile key={event.id} event={event} lang={lang} now={now} />
            ))}
          </HomeRail>
        ) : null}

        {tables.length >= 3 ? (
          <HomeRail title={en ? "Book a table tonight" : "Bóka borð í kvöld"} href="/matur-og-drykkur" label="rail-bord" seeAll={s.seeAll} lang={lang}>
            {tables.map((place) => {
              const action = bookingAction(place);
              const picture = restaurantPicture(place.image ?? committedRestaurant(place.id), `${place.name} / ${place.bookingProvider === "noona" ? "noona.is" : "dineout.is"}`);
              if (!picture) return null;
              return (
                <li key={place.id} className="w-[240px] shrink-0 snap-start">
                  <article data-card="restaurant" className="relative overflow-hidden rounded-[16px] border border-line bg-paper-2">
                    <div className="relative aspect-[4/3] bg-paper-3">
                      <StoredImage picture={picture} sizes="240px" alt="" mark="restaurant" />
                      <ImageCredit text={pictureCredit(picture)} lang={lang} />
                    </div>
                    <div className="p-3">
                      <h3 className="break-words text-base font-semibold leading-snug">{place.name}</h3>
                      <p className="break-words text-sm text-ink-2">{[place.city, place.cuisine ? cuisineLabel(place.cuisine.split(";")[0]!, lang) : null].filter(Boolean).join(" · ")}</p>
                      <div className="relative z-10 mt-2">
                        <BookingButton action={action} lang={lang} variant="quiet" className="w-full" />
                      </div>
                    </div>
                  </article>
                </li>
              );
            })}
          </HomeRail>
        ) : null}

        {kidsRail.length ? (
          <HomeRail title={en ? "For kids" : "Fyrir börn"} href="/fyrir-born" label="rail-born" seeAll={s.seeAll} lang={lang}>
            {kidsRail.slice(0, 12).map((event) => (
              <li key={event.id} className="w-[240px] shrink-0 snap-start">
                <BleedCard event={event} lang={lang} now={now} sizes="240px" rail />
              </li>
            ))}
          </HomeRail>
        ) : null}

        {stageRail.length ? (
          <HomeRail title={en ? "Theatre and comedy" : "Leikhús og uppistand"} href="/leikhus" label="rail-leikhus" seeAll={s.seeAll} lang={lang}>
            {stageRail.slice(0, 12).map((event) => (
              <li key={event.id} className="w-[240px] shrink-0 snap-start">
                <BleedCard event={event} lang={lang} now={now} sizes="240px" rail />
              </li>
            ))}
          </HomeRail>
        ) : null}

        {plans.length ? (
          <section className="mt-10 mb-4" aria-labelledby="hugmyndir">
            <div className="mb-4 flex items-end justify-between gap-4">
              <h2 id="hugmyndir" className="plakat text-2xl sm:text-3xl">
                {en ? "Ideas for tonight" : "Hugmyndir fyrir kvöldið"}
              </h2>
              <Link href="/hugmyndir" className="inline-flex h-12 shrink-0 items-center text-sm font-semibold">
                {s.seeAll} →
              </Link>
            </div>
            <Suspense fallback={<PlanGrid plans={plans} lang={lang} bySlug={bySlug} />}>
              <PlansOrdered plans={plans} weatherInput={weatherInput} lang={lang} bySlug={bySlug} />
            </Suspense>
          </section>
        ) : null}
      </Container>
      </Suspense>
    </>
  );
}

async function weatherFor(input: Parameters<typeof loadWeatherSnapshot>[0], events: EventSummary[]): Promise<WeatherSnapshot> {
  const weather = await cachedWeather(input);
  if (weather.aurora) weather.aurora.warm = warmUpPlaces(input.area, input.now, input.lang, events);
  return weather;
}

async function HomeWeather({ weatherInput, events, lang }: { weatherInput: Parameters<typeof loadWeatherSnapshot>[0]; events: EventSummary[]; lang: Lang }) {
  const weather = await weatherFor(weatherInput, events);
  return <WeatherBlock weather={weather} lang={lang} />;
}

function TonightRows({ items, lang, now }: { items: EventSummary[]; lang: Lang; now: Date }) {
  return (
    <ol>
      {items.map((event) => (
        <li key={event.id}>
          <CompactRow event={event} lang={lang} now={now} />
        </li>
      ))}
    </ol>
  );
}

async function TonightOrdered({ items, weatherInput, lang, now }: { items: EventSummary[]; weatherInput: Parameters<typeof loadWeatherSnapshot>[0]; lang: Lang; now: Date }) {
  const weather = await cachedWeather(weatherInput);
  return <TonightRows items={orderByMood(items, weather.mood, settingOf)} lang={lang} now={now} />;
}

function PlanGrid({ plans, lang, bySlug }: { plans: EveningPlan[]; lang: Lang; bySlug: Map<string, EventSummary> }) {
  return (
    <ol className="grid gap-4 min-[820px]:grid-cols-3">
      {plans.map((plan) => (
        <PlanCard key={plan.id} plan={plan} lang={lang} bySlug={bySlug} />
      ))}
    </ol>
  );
}

async function PlansOrdered({ plans, weatherInput, lang, bySlug }: { plans: EveningPlan[]; weatherInput: Parameters<typeof loadWeatherSnapshot>[0]; lang: Lang; bySlug: Map<string, EventSummary> }) {
  const weather = await cachedWeather(weatherInput);
  const ordered = orderByMood(plans, weather.mood, (plan) => settingOf({ categorySlug: plan.categorySlug, title: plan.eventTitle }));
  return <PlanGrid plans={ordered} lang={lang} bySlug={bySlug} />;
}

function shownPicture<T extends { variants: unknown[] }>(picture: T | null | undefined): T | null {
  return picture && picture.variants.length > 0 ? picture : null;
}

function PlanCard({ plan, lang, bySlug }: { plan: EveningPlan; lang: Lang; bySlug: Map<string, EventSummary> }) {
  const en = lang === "en";
  const restaurant = plan.steps.find((step) => step.kind === "restaurant");
  const event = plan.steps.find((step) => step.kind === "event");
  const slug = event?.href.match(/\/vidburdir\/([^/?#]+)/)?.[1];
  const planHref = slug ? `/kvoldid-thitt/${slug}` : "/hugmyndir";
  const eventPicture = shownPicture(slug ? bySlug.get(slug)?.picture ?? null : null);
  const restaurantPicture = shownPicture(plan.picture?.origin === "restaurant" ? plan.picture : null);
  const walk = walkLabel(plan.walkMin, lang);
  const price = statedPrice(plan, lang);
  const dinner = restaurant?.when ? formatTime(new Date(restaurant.when), lang) : null;
  const show = event?.when ? formatTime(new Date(event.when), lang) : null;
  return (
    <li className="overflow-hidden rounded-[16px] border border-line bg-paper">
      <div className="grid grid-cols-2">
        <div className="relative aspect-[4/3] bg-paper-3">
          {restaurantPicture ? <StoredImage picture={restaurantPicture} sizes="(min-width: 820px) 190px, 50vw" alt="" mark="restaurant" /> : <GeneratedPoster title={restaurant?.title ?? (en ? plan.titleEn : plan.titleIs)} category="matur-og-drykkur" lang={lang} />}
        </div>
        <div className="relative aspect-[4/3] bg-paper-3">
          {eventPicture && !eventPicture.fromVenue ? <StoredImage picture={eventPicture} sizes="(min-width: 820px) 190px, 50vw" alt="" mark="event" /> : <GeneratedPoster title={event?.title ?? (en ? plan.titleEn : plan.titleIs)} category={plan.categorySlug} lang={lang} />}
        </div>
      </div>
      <div className="p-4">
        <h3 className="display break-words text-xl leading-tight">
          <PlanTitle plan={plan} en={en} />
        </h3>
        <p className="mt-2 break-words text-sm text-ink-2">
          {[dinner && restaurant ? `${dinner} ${restaurant.title}` : restaurant?.title, show && event ? `${show} ${event.title}` : event?.title].filter(Boolean).join(" · ")}
        </p>
        {walk || price ? <p className="mt-1 break-words text-sm text-ink-2">{[walk, price].filter(Boolean).join(" · ")}</p> : null}
        {pictureCredit(restaurantPicture) ? <p data-credit className="mt-1 text-xs text-ink-2">{en ? "Photo: " : "Mynd: "}{pictureCredit(restaurantPicture)}</p> : null}
        <div className="mt-3">
          <Link href={planHref} className="inline-flex min-h-12 w-full items-center justify-center rounded-sm bg-red px-4 text-base font-semibold text-red-ink">
            {en ? "Your evening" : "Kvöldið þitt"}
          </Link>
        </div>
      </div>
    </li>
  );
}
