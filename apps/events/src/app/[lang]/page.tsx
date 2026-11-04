import type { Metadata } from "next";
import { DigestSignup } from "@/components/digest-signup";
import { EventRail } from "@/components/event-rail";
import { Link } from "@/components/lang";
import { SearchForm } from "@/components/site-chrome";
import { CategoryTile, VenueTile } from "@/components/tiles";
import { Chip, Container, Rail, SectionHeader } from "@/components/ui";
import { t, toLang } from "@/lib/i18n";
import { alternates } from "@/lib/seo";
import { SITE_DESCRIPTION } from "@/lib/site";
import { listEvents, listPinned, type EventSummary } from "@/server/data/events";
import { listCategories, listVenues } from "@/server/data/places";

// ISR: "tonight" and "new on sale" move with the clock, so refresh every 5 minutes.
export const revalidate = 300;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { description: lang === "en" ? t(lang).heroSub : SITE_DESCRIPTION, alternates: alternates("/", lang) };
}

/** A rail with fewer cards than this borrows from its fallback window instead. */
const MIN_CARDS = 4;
/** "Vinsælt" needs this many events with real signals before it is shown under that name. */
const MIN_POPULAR = 4;

type RailData = { title: string; href: string; events: EventSummary[] };

/** The first window that has enough events wins; otherwise windows are merged in order, without repeats. */
function pick(windows: RailData[]): RailData {
  const enough = windows.find((w) => w.events.length >= MIN_CARDS);
  if (enough) return enough;
  const seen = new Set<string>();
  const events: EventSummary[] = [];
  let last = windows[0]!;
  for (const w of windows) {
    if (events.length >= MIN_CARDS) break;
    for (const e of w.events) {
      if (seen.has(e.id)) continue;
      seen.add(e.id);
      events.push(e);
    }
    last = w;
  }
  return { title: last.title, href: last.href, events: events.slice(0, 10) };
}

export default async function HomePage({ params }: Props) {
  const lang = toLang((await params).lang);
  const s = t(lang);
  const r = s.rails;
  // Date rails rank by importance within their window (ticketed and headline first, weekly library
  // sessions and long exhibitions last). Those are still in search and on their category pages.
  const top = { sort: "mikilvaegt" as const };
  const [pinned, tonight, tomorrow, week, weekend, month, fresh, recentlyOnSale, trending, highlights, kids, categories, venues] = await Promise.all([
    listPinned(10),
    listEvents({ when: "ikvold", ...top }, 10),
    listEvents({ when: "amorgun", ...top }, 10),
    listEvents({ when: "vikan", ...top }, 10),
    listEvents({ when: "helgin", ...top }, 10),
    listEvents({ when: "manudur", ...top }, 10),
    listEvents({ newOnSale: true, sort: "nytt" }, 10),
    listEvents({ sort: "nytt" }, 10),
    listEvents({ sort: "vinsaelt", when: "manudur" }, 10),
    listEvents({ when: "manudur", ...top }, 20),
    listEvents({ kids: true, ...top }, 10),
    listCategories(),
    listVenues(),
  ]);

  // Thin windows widen: tonight → tonight and tomorrow → the coming days; weekend → this week → this month;
  // new on sale (last 7 days) → most recently on sale, whenever that was.
  const first = pick([
    { title: r.tonight, href: "/vidburdir?hvenaer=ikvold", events: tonight },
    { title: r.tonightTomorrow, href: "/vidburdir?hvenaer=amorgun", events: [...tonight, ...tomorrow] },
    { title: r.nextDays, href: "/vidburdir?hvenaer=vikan", events: week },
  ]);
  const second = pick([
    { title: r.weekend, href: "/vidburdir?hvenaer=helgin", events: weekend },
    { title: r.thisWeek, href: "/vidburdir?hvenaer=vikan", events: week.filter((e) => !first.events.some((f) => f.id === e.id)) },
    { title: r.soon, href: "/vidburdir?hvenaer=manudur", events: month },
  ]);
  const third = pick([
    { title: r.newOnSale, href: "/vidburdir?nytt=1", events: fresh },
    { title: r.recentlyOnSale, href: "/vidburdir?rodun=nytt", events: recentlyOnSale },
  ]);
  // "Vinsælt" is real signals only (saves, views, ticket clicks over 7 days). Until enough events
  // have them, the rail shows the biggest upcoming events by importance, under an honest title.
  const popular = trending.filter((e) => e.score > 0);
  const shown = new Set([...first.events, ...second.events].map((e) => e.id));
  const popularRail: RailData =
    popular.length >= MIN_POPULAR
      ? { title: r.popular, href: "/vidburdir?rodun=vinsaelt", events: popular }
      : { title: r.highlights, href: "/vidburdir?rodun=mikilvaegt&hvenaer=manudur", events: highlights.filter((e) => !shown.has(e.id)).slice(0, 10) };

  const quick = [
    { href: "/vidburdir?hvenaer=ikvold", label: s.tonight },
    { href: "/vidburdir?hvenaer=amorgun", label: s.tomorrow },
    { href: "/vidburdir?hvenaer=helgin", label: s.weekend },
    { href: "/vidburdir?okeypis=1", label: s.free },
    { href: "/vidburdir?born=1", label: s.forKids },
    { href: "/hatidir", label: s.nav.festivals },
  ];

  return (
    <Container>
      <section className="pt-8 sm:pt-14" aria-labelledby="hero-title">
        <h1 id="hero-title" className="max-w-3xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
          {s.heroTitle}
          <span className="text-accent">?</span>
        </h1>
        <p className="mt-3 max-w-xl text-muted sm:text-lg">{s.heroSub}</p>
        <SearchForm lang={lang} className="mt-6 max-w-xl md:hidden" />
        <nav aria-label={s.quickLinks} className="rail -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          {quick.map((q) => (
            <Chip key={q.href} href={q.href}>
              {q.label}
            </Chip>
          ))}
        </nav>
      </section>

      <EventRail title={r.editorsPicks} events={pinned} lang={lang} priority />
      <EventRail
        title={first.title}
        href={first.href}
        events={first.events}
        lang={lang}
        priority={pinned.length === 0}
        empty={
          <p className="text-muted">
            {s.nothingTonight}{" "}
            <Link href="/vidburdir?hvenaer=amorgun" className="font-semibold text-accent hover:underline">
              {s.seeTomorrow}
            </Link>
          </p>
        }
      />
      <EventRail title={second.title} href={second.href} events={second.events} lang={lang} />
      <EventRail title={third.title} href={third.href} events={third.events} lang={lang} />
      <EventRail title={popularRail.title} href={popularRail.href} events={popularRail.events} lang={lang} />

      <section aria-labelledby="flokkar" className="mt-12">
        <SectionHeader id="flokkar" title={s.nav.categories} href="/flokkar" linkLabel={s.seeAll} />
        <Rail label={s.nav.categories}>
          {categories.map((c) => (
            <li key={c.id} className="w-[42%] shrink-0 sm:w-[200px]">
              <CategoryTile category={c} lang={lang} sizes="(min-width: 640px) 200px, 42vw" />
            </li>
          ))}
        </Rail>
      </section>

      <DigestSignup className="mt-12" />

      <EventRail title={r.kids} href="/vidburdir?born=1" events={kids} lang={lang} />

      <section aria-labelledby="stadir" className="mt-12">
        <SectionHeader id="stadir" title={s.nav.venues} href="/stadir" linkLabel={s.seeAll} />
        <Rail label={s.nav.venues}>
          {venues.slice(0, 12).map((v) => (
            <li key={v.id} className="w-[42%] shrink-0 sm:w-[200px]">
              <VenueTile venue={v} lang={lang} sizes="(min-width: 640px) 200px, 42vw" />
            </li>
          ))}
        </Rail>
      </section>
    </Container>
  );
}
