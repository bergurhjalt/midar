import type { Metadata } from "next";
import { EventGrid } from "@/components/cards/event-card";
import { DateStrip } from "@/components/date-strip";
import { DigestSignup } from "@/components/digest-signup";
import { EventRail } from "@/components/event-rail";
import { Link } from "@/components/lang";
import { VenueTile } from "@/components/tiles";
import { Container, Rail, SectionHeader } from "@/components/ui";
import { inkFor } from "@/lib/categories";
import { toPageParams } from "@/lib/filters";
import { formatCount, t, toLang } from "@/lib/i18n";
import { alternates } from "@/lib/seo";
import { SITE_DESCRIPTION } from "@/lib/site";
import { formatDayLabel, type WhenKey } from "@/lib/time";
import { countUpcoming, listByDay, listEvents, listOngoing, listPinned, type EventSummary } from "@/server/data/events";
import { listVenues } from "@/server/data/places";

// ISR: "tonight" and "new on sale" move with the clock, so refresh every 5 minutes.
export const revalidate = 300;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { description: lang === "en" ? t(lang).heroSub : SITE_DESCRIPTION, alternates: alternates("/", lang) };
}

/** A rail with fewer cards than this borrows from its fallback window instead. */
const MIN_CARDS = 4;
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
  const now = new Date();
  const top = { sort: "mikilvaegt" as const };
  const [pinned, todayGroups, weekend, week, month, fresh, recentlyOnSale, trending, highlights, films, matches, ongoing, kids, venues, total] = await Promise.all([
    listPinned(10),
    listByDay({}, { days: 1, perDay: 12, now }),
    listEvents({ when: "helgin", ...top }, 10),
    listEvents({ when: "vikan", ...top }, 10),
    listEvents({ when: "manudur", ...top }, 10),
    listEvents({ newOnSale: true, sort: "nytt" }, 10),
    listEvents({ sort: "nytt" }, 10),
    listEvents({ sort: "vinsaelt", when: "manudur" }, 10),
    listEvents({ when: "manudur", ...top }, 20),
    listEvents({ kinds: ["film"], when: "vikan", ...top }, 12),
    listEvents({ kinds: ["match"], when: "vikan", sort: "dags" }, 10),
    listOngoing({}, 12, now),
    listEvents({ kids: true, when: "vikan", ...top }, 10),
    listVenues(),
    countUpcoming(now),
  ]);

  const tonight = todayGroups.groups[0]?.items ?? [];
  const second = pick([
    { title: r.weekend, href: "/vidburdir?hvenaer=helgin", events: weekend },
    { title: r.thisWeek, href: "/vidburdir?hvenaer=vikan", events: week.filter((e) => !tonight.some((f) => f.id === e.id)) },
    { title: r.soon, href: "/vidburdir?hvenaer=manudur", events: month },
  ]);
  const third = pick([
    { title: r.newOnSale, href: "/vidburdir?nytt=1", events: fresh },
    { title: r.recentlyOnSale, href: "/vidburdir?rodun=nytt", events: recentlyOnSale },
  ]);
  const popular = trending.filter((e) => e.score > 0);
  const shown = new Set([...tonight, ...second.events].map((e) => e.id));
  const popularRail: RailData =
    popular.length >= MIN_POPULAR
      ? { title: r.popular, href: "/vidburdir?rodun=vinsaelt", events: popular }
      : { title: r.highlights, href: "/vidburdir?rodun=mikilvaegt&hvenaer=manudur", events: highlights.filter((e) => !shown.has(e.id)).slice(0, 10) };
  const hrefFor = (sel: { day?: string; when?: WhenKey }) => `/vidburdir?${toPageParams({ day: sel.day, when: sel.when }).toString()}`;
  const todayKey = todayGroups.groups[0]?.day;

  return (
    <>
      <section className="border-b border-line" aria-labelledby="hero-title">
        <Container className="pt-8 sm:pt-12">
          <p className="eyebrow text-ink-2">{s.heroCount(formatCount(total, lang))}</p>
          <h1 id="hero-title" className="plakat mt-1 text-hero">
            {s.heroTitle} <span className="font-serif font-normal normal-case italic tracking-normal text-red" style={{ fontStretch: "100%" }}>{s.heroAccent}</span>
            <span className="text-red">?</span>
          </h1>
          <DateStrip lang={lang} hrefFor={hrefFor} now={now} showAny={false} className="mt-6 pb-5" />
        </Container>
      </section>

      <Container>
        <EventRail title={r.editorsPicks} events={pinned} lang={lang} priority now={now} />

        <section aria-labelledby="ikvold" className="mt-12">
          <SectionHeader id="ikvold" title={r.tonight} eyebrow={todayKey ? formatDayLabel(new Date(`${todayKey}T12:00:00Z`), now, lang) : undefined} href="/vidburdir?dagur=today" linkLabel={s.seeAll} />
          {tonight.length === 0 ? (
            <p className="text-ink-2">
              {s.nothingTonight}{" "}
              <Link href="/vidburdir?hvenaer=amorgun" className="font-semibold underline underline-offset-4">
                {s.seeTomorrow}
              </Link>
            </p>
          ) : (
            <EventGrid events={tonight} lang={lang} day={todayKey} now={now} priorityCount={pinned.length ? 0 : 4} />
          )}
        </section>

        <EventRail title={second.title} href={second.href} events={second.events} lang={lang} now={now} />
        <EventRail title={r.cinema} href="/bio" events={films} lang={lang} ink={inkFor("kvikmyndir")} now={now} />
        <EventRail title={r.ongoing} href="/vidburdir?igangi=1&tegund=exhibition,programme" events={ongoing} lang={lang} ink={inkFor("syningar")} now={now} />
        <EventRail title={r.matches} href="/ithrottir" events={matches} lang={lang} ink={inkFor("ithrottir")} now={now} />
        <EventRail title={third.title} href={third.href} events={third.events} lang={lang} now={now} />
        <EventRail title={popularRail.title} href={popularRail.href} events={popularRail.events} lang={lang} now={now} />
        <EventRail title={r.kids} href="/fyrir-born" events={kids} lang={lang} ink={inkFor("fjolskyldan")} now={now} />

        <DigestSignup className="mt-14" />

        <section aria-labelledby="stadir" className="mt-14">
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
    </>
  );
}
