import type { Metadata } from "next";
import { cache } from "react";
import { List, Map as MapIcon } from "lucide-react";
import { BookingButton } from "@/components/booking-button";
import { PlaceCard } from "@/components/cards/place-card";
import { PlanCard } from "@/components/plan-card";
import { ScrollFade } from "@/components/scroll-fade";
import { SegmentedTabs } from "@/components/segmented-tabs";
import { BleedCard, CompactRow, HomeRail, PosterTile, restaurantPicture } from "@/components/home-board";
import { DoColumns } from "@/components/home-tabs";
import { JsonLd } from "@/components/json-ld";
import { FilterBar } from "@/components/filters";
import { Link } from "@/components/lang";
import { LazyMap, type MapPoint } from "@/components/map";
import { SearchForm } from "@/components/site-chrome";
import { Container, EmptyState } from "@/components/ui";
import { WeatherBlock } from "@/components/weather-block";
import { bookingAction, bookingProviderOf } from "@/lib/booking";
import { CATEGORIES, categoryLabel } from "@/lib/categories";
import { imgAttrs, markSharedPictures } from "@/lib/images";
import { preload } from "react-dom";
import { parsePageParams, toPageParams, type EventFilters, type PageView } from "@/lib/filters";
import { groupListings, groupWorks, isStage, workKey } from "@/lib/group-listings";
import { applyIntent, parseIntent } from "@/lib/intent";
import { eventTitle, t, toLang, type Lang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { absoluteUrl, SITE_NAME } from "@/lib/site";
import { localize } from "@/lib/i18n";
import { placeName } from "@/lib/place-name";
import { committedRestaurant } from "@/lib/image-manifest";
import { cuisineLabel, restaurantLine, restaurantSnapshot } from "@/lib/restaurants";
import { slugForRestaurant } from "@/lib/restaurant-slug";
import { placeHomeItems } from "@/lib/tonight";
import { formatTime, formatWeekdayDate, type WhenKey } from "@/lib/time";
import { orderByMood, settingOf, warmUpPlaces, type Mood } from "@/lib/weather";
import { LastChanceCard } from "@/components/last-chance-card";
import { loadEveningPlans } from "@/server/date-plan";
import { listEvents, listTonight, type EventSummary } from "@/server/data/events";
import { listLastChance } from "@/server/data/last-chance";
import { listRegions } from "@/server/data/places";
import { loadWeatherSnapshot } from "@/server/weather";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const WHEN: WhenKey[] = ["idag", "ikvold", "helgin"];
/** Candidates per rail. The mosaic and the columns take their works first, so a rail needs more than the 12 it shows. */
const RAIL_POOL = 36;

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
    const line = e.allDay ? `${eventTitle(e, lang)} · ${lang === "en" ? "Time TBC" : "Tími ÓSTAÐFEST"}` : `${eventTitle(e, lang)} · ${formatTime(e.nextStart, lang)}`;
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

const BLOB_ORIGIN = "https://drf0ac4rmxopl6ny.public.blob.vercel-storage.com/";

/** The LCP picture is served from this origin, so it reuses the document connection. */
function sameOriginPicture(picture: NonNullable<EventSummary["picture"]>): NonNullable<EventSummary["picture"]> {
  return {
    ...picture,
    variants: picture.variants.map((variant) => ({
      ...variant,
      url: variant.url.startsWith(BLOB_ORIGIN) ? `/hero-image/${variant.url.slice(BLOB_ORIGIN.length)}` : variant.url,
    })),
  };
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
  // The hero only needs today's list, tonight, and the regions. Rails and evening plans stream after it.
  // Weather stays in this first wait so the daylight and mood lines are in the first HTML.
  const [rawToday, regions, rawTonight, rawTomorrow, rawWeekend, weather, lastChanceItems] = await Promise.all([
    dinner ? Promise.resolve([] as EventSummary[]) : listEvents({ ...shared, when: "idag", sort: "mikilvaegt" }, 24, undefined, now),
    listRegions(lang, now),
    dinner ? Promise.resolve([] as EventSummary[]) : listTonight({ ...shared, sort: "dags" }, now, 24),
    dinner ? Promise.resolve([] as EventSummary[]) : listEvents({ ...shared, when: "amorgun", sort: "mikilvaegt" }, 8, undefined, now),
    dinner ? Promise.resolve([] as EventSummary[]) : listEvents({ ...shared, when: "helgin", sort: "mikilvaegt" }, 24, undefined, now),
    loadWeatherSnapshot({
      lang,
      area: weatherArea,
      region: filters.region,
      now,
      fixture: raw.vedur,
    }),
    dinner ? Promise.resolve([]) : listLastChance({ now, region: filters.region, frozenClock: Boolean(parsedClock && !Number.isNaN(parsedClock.getTime())) }),
  ]);
  if (weather.aurora) weather.aurora.warm = warmUpPlaces(weatherArea, now, lang, rawTonight);
  // One picture on two different events (a hall's photo on each of its events) is the venue's, not either event's: those cards get the poster.
  const marked = new Map(markSharedPictures([...new Map([rawToday, rawTonight, rawTomorrow, rawWeekend].flat().map((e) => [e.id, e])).values()], (e) => workKey(e.title)).map((e) => [e.id, e]));
  const fix = (list: EventSummary[]) => list.map((e) => marked.get(e.id) ?? e);
  const [today, tonightRaw, tomorrow, weekend] = [rawToday, rawTonight, rawTomorrow, rawWeekend].map(fix) as [EventSummary[], EventSummary[], EventSummary[], EventSummary[]];
  const tonight = orderByMood(tonightRaw, weather.mood, settingOf);
  const countFor = (key: WhenKey) => (key === "ikvold" ? tonight : key === "helgin" ? weekend : today).length;
  const when: WhenKey = explicitWhen ?? (WHEN.find((key) => countFor(key) > 0) ?? "idag");
  filters.when = when;
  const featured = when === "ikvold" ? tonight : when === "helgin" ? weekend : today;
  // 360px on a phone keeps Lighthouse (1.75x) on the 640 px file. A 3x phone still asks for 960.
  const heroSizes = "(min-width: 1440px) 720px, (min-width: 1024px) calc(100vw - 64px), (min-width: 640px) calc(100vw - 48px), 360px";
  const placed = placeHomeItems({
    keyOf: (event) => workKey(event.title),
    tonight: groupListings(tonight),
    tomorrow: groupWorks(tomorrow),
    weekend: groupWorks(weekend),
    mosaic: pickMosaic(when === "ikvold" ? tonight : featured),
    rails: [],
  });
  // One layout for every width (no hidden phone copy): the columns are tabs under 820 px and side by side above.
  const layout = placed.wide;
  const mosaic = layout.mosaic;
  const [hero, ...rest] = mosaic;
  // Start the LCP image from the document head. On the preview the hero tag sits ~39 KB into a streamed page, and Lighthouse mobile counted 1.3 to 2.1 s of resource-load delay before that request started.
  const heroPicture = hero?.picture && !hero.picture.fromVenue ? sameOriginPicture(hero.picture) : null;
  const lcp = heroPicture ? imgAttrs(heroPicture, 640) : null;
  if (lcp) preload(lcp.src, { as: "image", fetchPriority: "high", imageSrcSet: lcp.srcSet, imageSizes: heroSizes });
  const columns = [
    { key: "ikvold", title: en ? "Tonight" : "Í kvöld", href: "/vidburdir?hvenaer=ikvold", items: layout.tonight },
    { key: "amorgun", title: en ? "Tomorrow" : "Á morgun", href: "/vidburdir?hvenaer=amorgun", items: layout.tomorrow },
    { key: "helgin", title: en ? "This weekend" : "Um helgina", href: "/vidburdir?hvenaer=helgin", items: layout.weekend },
  ];
  const href = (patch: Partial<EventFilters> & { view?: PageView }) => {
    const q = toPageParams({ ...filters, q: parsed.filters.q, page: undefined, view: parsed.view, ...patch }).toString();
    return q ? `/?${q}` : "/";
  };
  const plansBanner = await HomePlansBanner({ lang, area, now, view: parsed.view });
  const rails = await HomeRails({
    lang,
    area,
    now,
    dinner,
    mood: weather.mood,
    core: [...today, ...tonight, ...tomorrow, ...weekend],
    usedKeys: columns.flatMap((col) => col.items.map((event) => workKey(event.title))).concat(mosaic.map((event) => workKey(event.title))),
    lastChanceItems,
  });
  const viewClass = "inline-flex size-12 items-center justify-center rounded-md aria-[current=true]:bg-ink aria-[current=true]:text-paper";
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
  // Home data is awaited above, including the rails, so the first HTML already has the weather line.
  return (
    <>
      {/* Marks the home for CSS: the header search hides itself here (globals.css), decided on the server. */}
      <span data-home hidden />
      <link rel="preconnect" href="https://drf0ac4rmxopl6ny.public.blob.vercel-storage.com" />
      {lcp ? <link rel="preload" as="image" href={lcp.src} imageSrcSet={lcp.srcSet} imageSizes={heroSizes} fetchPriority="high" /> : null}
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: absoluteUrl(localize("/", lang)), inLanguage: lang }} />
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

      <p className="sr-only" aria-live="polite">
        {parsed.filters.q || filters.region || filters.price || filters.kids ? (en ? `${featured.length} events` : `${featured.length} viðburðir`) : ""}
      </p>
      <Container>
        {parsed.view === "kort" && !dinner ? (
          <div className="mt-4">
            <LazyMap points={groupByVenue(featured, lang)} frameClassName="h-[60vh] min-h-80" initiallyOpen />
          </div>
        ) : hero ? (
          <div className="mt-2 flex flex-col gap-2 min-[1440px]:grid min-[1440px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <BleedCard event={heroPicture ? { ...hero, picture: heroPicture } : hero} lang={lang} now={now} priority large heading="h2" sizes={heroSizes} className="aspect-[4/3] min-[820px]:aspect-[16/9] min-[1440px]:aspect-auto min-[1440px]:h-full min-[1440px]:min-h-[440px]" />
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
          <EmptyState title={dinner ? s.dinnerSoon : when === "ikvold" ? (today.length ? s.nothingTonight : en ? "Nothing on tonight." : "Ekkert á dagskrá í kvöld.") : s.nothingToday}>
            <Link href={dinner ? "/matur-og-drykkur" : "/vidburdir?hvenaer=amorgun"} className="inline-flex min-h-12 min-w-12 items-center font-semibold underline underline-offset-4">
              {dinner ? (en ? "Food and drink" : "Matur og drykkur") : s.seeTomorrow}
            </Link>
          </EmptyState>
        )}
        <WeatherBlock weather={weather} lang={lang} />
        {plansBanner}
      </Container>

      <Container>
        {columns.length ? (
          <section className="mt-10" aria-labelledby="haegt-ad-gera">
            <h2 id="haegt-ad-gera" className="plakat mb-4 text-2xl sm:text-3xl" lang={lang}>
              {en ? "What you can do" : "Hvað er hægt að gera"}
            </h2>
            <DoColumns labels={columns.map((col) => col.title)} label={en ? "When" : "Hvenær"}>
              {columns.map((col) => (
                <div key={col.key}>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-2">{col.title}</h3>
                  {col.key === "ikvold" && tonight.length === 0 ? (
                    <p className="mb-2 text-sm text-ink-2">
                      {today.length ? (en ? "Nothing more on tonight. " : "Ekkert meira á dagskrá í kvöld. ") : en ? "Nothing on tonight. " : "Ekkert á dagskrá í kvöld. "}
                      <Link href="/bio" className="inline-flex min-h-12 min-w-12 items-center justify-center font-semibold underline">{en ? "Cinema" : "Bíó"}</Link>
                      {" · "}
                      <Link href="/matur-og-drykkur" className="inline-flex min-h-12 items-center font-semibold underline">{en ? "Book a table" : "Panta borð"}</Link>
                    </p>
                  ) : null}
                  <ol>
                    {col.items.map((event) => (
                      <li key={event.id}>
                        <CompactRow event={event} lang={lang} now={now} />
                      </li>
                    ))}
                  </ol>
                  {col.items.length ? (
                    <Link href={col.href} className="mt-2 inline-flex h-12 items-center text-sm font-semibold">
                      {s.seeAll} →
                    </Link>
                  ) : col.key !== "ikvold" ? (
                    <p className="text-sm text-ink-2">{en ? "Nothing listed." : "Ekkert á skrá."}</p>
                  ) : null}
                </div>
              ))}
            </DoColumns>
          </section>
        ) : null}

        {rails}
      </Container>
    </>
  );
}

const homePlans = cache(async (area: string, at: number) => {
  const now = new Date(at);
  const [tonight, weekend] = await Promise.all([
    loadEveningPlans({ when: "ikvold", day: null, vibe: "allt", area, budget: "skiptir-ekki", idea: null, swap: 0 }, now),
    loadEveningPlans({ when: "helgin", day: null, vibe: "allt", area, budget: "skiptir-ekki", idea: null, swap: 0 }, now),
  ]);
  return tonight.length ? tonight : weekend;
});

async function HomePlansBanner({ lang, area, now, view }: { lang: Lang; area: string; now: Date; view: PageView }) {
  const plans = await homePlans(area, now.getTime());
  if (!plans.length || view === "kort") return null;
  const en = lang === "en";
  return (
    <div className="mt-4 flex min-h-16 items-center justify-between gap-4 rounded-md border border-line bg-paper-2 px-4 py-3">
      <span className="min-w-0">
        <span className="display block break-words text-lg leading-snug" lang={lang}>{en ? "Ideas for tonight" : "Hugmyndir fyrir kvöldið"}</span>
        <span className="block text-sm text-ink-2">{en ? "Three evenings from published restaurants and events." : "Þrjú kvöld úr birtum veitingastöðum og viðburðum."}</span>
      </span>
      <Link href="/hugmyndir" className="inline-flex min-h-12 shrink-0 items-center rounded-sm border border-line-strong bg-paper px-4 text-sm font-semibold hover:bg-paper-3">
        {en ? "See ideas" : "Skoða hugmyndir"}
      </Link>
    </div>
  );
}

async function HomeRails({
  lang,
  area,
  now,
  dinner,
  mood,
  core,
  usedKeys,
  lastChanceItems,
}: {
  lang: Lang;
  area: string;
  now: Date;
  dinner: boolean;
  mood: Mood | null;
  core: EventSummary[];
  usedKeys: string[];
  lastChanceItems: Awaited<ReturnType<typeof listLastChance>>;
}) {
  const en = lang === "en";
  const s = t(lang);
  const lastChance = lastChanceItems;
  const [rawMusic, rawFilms, rawKids, rawTheatre, rawComedy, plansRaw] = await Promise.all([
    dinner ? Promise.resolve([] as EventSummary[]) : listEvents({ category: "tonlist", when: "vikan", sort: "mikilvaegt" }, RAIL_POOL, undefined, now),
    dinner ? Promise.resolve([] as EventSummary[]) : listEvents({ kinds: ["film"], when: "vikan", sort: "mikilvaegt" }, RAIL_POOL, undefined, now),
    dinner ? Promise.resolve([] as EventSummary[]) : listEvents({ kids: true, when: "vikan", sort: "mikilvaegt" }, RAIL_POOL, undefined, now),
    dinner ? Promise.resolve([] as EventSummary[]) : listEvents({ category: "leikhus", when: "vikan", sort: "mikilvaegt" }, RAIL_POOL, undefined, now),
    dinner ? Promise.resolve([] as EventSummary[]) : listEvents({ category: "uppistand", when: "vikan", sort: "mikilvaegt" }, RAIL_POOL, undefined, now),
    homePlans(area, now.getTime()),
  ]);
  const plans = orderByMood(plansRaw, mood, (plan) => settingOf({ categorySlug: plan.categorySlug, title: plan.eventTitle }));
  const marked = new Map(markSharedPictures([...new Map([...core, ...rawMusic, ...rawFilms, ...rawKids, ...rawTheatre, ...rawComedy].map((e) => [e.id, e])).values()], (e) => workKey(e.title)).map((e) => [e.id, e]));
  const fix = (list: EventSummary[]) => list.map((e) => marked.get(e.id) ?? e);
  const music = fix(rawMusic);
  const films = fix(rawFilms);
  const kids = fix(rawKids);
  const stage = [...fix(rawTheatre), ...fix(rawComedy)].filter(isStage).sort((a, b) => a.nextStart.getTime() - b.nextStart.getTime());
  const used = new Set(usedKeys);
  const take = (items: EventSummary[]) => {
    const out: EventSummary[] = [];
    for (const event of items.filter(hasOwnPicture)) {
      const key = workKey(event.title);
      if (used.has(key)) continue;
      used.add(key);
      out.push(event);
      if (out.length >= 12) break;
    }
    return out.length >= 3 ? out : [];
  };
  const musicRail = take(groupWorks(music));
  const filmRail = take(groupWorks(films));
  const kidsRail = take(groupWorks(kids));
  const stageRail = take(groupWorks(stage));
  const shownTitles = new Set(usedKeys);
  for (const event of [...musicRail, ...filmRail, ...kidsRail, ...stageRail]) shownTitles.add(workKey(event.title));
  for (const plan of plans) shownTitles.add(workKey(plan.eventTitle));
  const lastChanceRail = lastChance.filter((item) => {
    const key = workKey(item.event.title);
    if (shownTitles.has(key)) return false;
    shownTitles.add(key);
    return true;
  }).slice(0, 12);
  const bookable = (place: (typeof restaurantSnapshot.places)[number]) => {
    const book = bookingAction(place);
    return (place.bookingProvider === "dineout" || place.bookingProvider === "noona") && book?.kind === "book" && restaurantPicture(place.image ?? committedRestaurant(place.id), place.name);
  };
  const localTables = restaurantSnapshot.places.filter((place) => bookable(place) && placeName(place.city) === placeName(area));
  const tables = (localTables.length >= 3 ? localTables : restaurantSnapshot.places.filter((place) => bookable(place))).slice(0, 12);
  const bySlug = new Map<string, EventSummary>();
  for (const event of [...core, ...music, ...films, ...kids, ...stage]) bySlug.set(event.slug, event);

  return (
    <>
      {musicRail.length ? (
        <HomeRail title={en ? "Concerts" : "Tónleikar"} href="/tonlist" label="rail-tonleikar" seeAll={s.seeAll} lang={lang}>
          {musicRail.map((event) => (
            <li key={event.id} className="w-[240px] shrink-0 snap-start sm:w-[280px]">
              <BleedCard event={event} lang={lang} now={now} sizes="(min-width: 640px) 280px, 240px" rail />
            </li>
          ))}
        </HomeRail>
      ) : null}
      {filmRail.length ? (
        <HomeRail title={en ? "At the cinema" : "Í bíó"} href="/bio" label="rail-bio" seeAll={s.seeAll} lang={lang}>
          {filmRail.map((event) => (
            <PosterTile key={event.id} event={event} lang={lang} now={now} />
          ))}
        </HomeRail>
      ) : null}
      {tables.length >= 3 ? (
        <HomeRail title={en ? "Book a table tonight" : "Panta borð í kvöld"} href="/matur-og-drykkur" label="rail-bord" seeAll={s.seeAll} lang={lang}>
          {tables.map((place) => {
            const action = bookingAction(place);
            const picture = restaurantPicture(place.image ?? committedRestaurant(place.id), `${place.name} / ${place.bookingProvider === "noona" ? "noona.is" : "dineout.is"}`);
            const slug = slugForRestaurant(place);
            if (!picture) return null;
            return (
              <li key={place.id} className="w-[280px] shrink-0 snap-start">
                <PlaceCard
                  href={slug ? `/matur-og-drykkur/${slug}` : place.website}
                  external={!slug}
                  lang={lang}
                  title={place.name}
                  lines={[[place.city, place.cuisine ? cuisineLabel(place.cuisine.split(";")[0]!, lang) : null].filter(Boolean).join(" · ") || restaurantLine(place, lang)]}
                  picture={picture}
                  poster={{ category: "matur-og-drykkur", line: placeName(place.city) }}
                  card="restaurant"
                  sizes="260px"
                  actions={
                    action ? (
                      <BookingButton action={action} lang={lang} placeName={place.name} provider={bookingProviderOf(place)} showProvider />
                    ) : null
                  }
                />
              </li>
            );
          })}
        </HomeRail>
      ) : null}
      {kidsRail.length ? (
        <HomeRail title={en ? "For kids" : "Fyrir börn"} href="/fyrir-born" label="rail-born" seeAll={s.seeAll} lang={lang}>
          {kidsRail.map((event) => (
            <li key={event.id} className="w-[240px] shrink-0 snap-start">
              <BleedCard event={event} lang={lang} now={now} sizes="240px" rail />
            </li>
          ))}
        </HomeRail>
      ) : null}
      {stageRail.length ? (
        <HomeRail title={en ? "Theatre and comedy" : "Leikhús og uppistand"} href="/leikhus" label="rail-leikhus" seeAll={s.seeAll} lang={lang}>
          {stageRail.map((event) => (
            <li key={event.id} className="w-[240px] shrink-0 snap-start">
              <BleedCard event={event} lang={lang} now={now} sizes="240px" rail />
            </li>
          ))}
        </HomeRail>
      ) : null}
      {lastChanceRail.length ? (
        <HomeRail title={en ? "Last chance" : "Síðasti séns"} href="/sidasti-sens" label="rail-sidasti-sens" seeAll={s.seeAll} lang={lang}>
          {lastChanceRail.map((item) => (
            <li key={item.key} className="w-[240px] shrink-0 snap-start">
              <LastChanceCard item={item} lang={lang} rail />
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
          <ol className="grid gap-6 min-[820px]:grid-cols-3">
            {plans.map((plan) => {
              const event = plan.steps.find((step) => step.kind === "event");
              const slug = event?.href.match(/\/vidburdir\/([^/?#]+)/)?.[1];
              return (
                <li key={plan.id}>
                  <PlanCard plan={plan} lang={lang} heading="h3" eventPicture={slug ? bySlug.get(slug)?.picture ?? null : null} />
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}
    </>
  );
}
