import type { Metadata } from "next";
import Link from "next/link";
import { EventRail } from "@/components/event-rail";
import { SearchForm } from "@/components/site-chrome";
import { CategoryTile, VenueTile } from "@/components/tiles";
import { Chip, Container, Rail, SectionHeader } from "@/components/ui";
import { SITE_DESCRIPTION } from "@/lib/site";
import { listEvents, type EventSummary } from "@/server/data/events";
import { listCategories, listVenues } from "@/server/data/places";

// ISR: "tonight" and "new on sale" move with the clock, so refresh every 5 minutes.
export const revalidate = 300;

export const metadata: Metadata = {
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
};

const QUICK = [
  { href: "/vidburdir?hvenaer=ikvold", label: "Í kvöld" },
  { href: "/vidburdir?hvenaer=amorgun", label: "Á morgun" },
  { href: "/vidburdir?hvenaer=helgin", label: "Um helgina" },
  { href: "/vidburdir?okeypis=1", label: "Ókeypis" },
  { href: "/vidburdir?born=1", label: "Fyrir börn" },
];

/** A rail with fewer cards than this borrows from its fallback window instead. */
const MIN_CARDS = 4;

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

export default async function HomePage() {
  const [tonight, tomorrow, week, weekend, month, fresh, recentlyOnSale, popular, kids, categories, venues] = await Promise.all([
    listEvents({ when: "ikvold" }, 10),
    listEvents({ when: "amorgun" }, 10),
    listEvents({ when: "vikan" }, 10),
    listEvents({ when: "helgin" }, 10),
    listEvents({ when: "manudur", sort: "vinsaelt" }, 10),
    listEvents({ newOnSale: true, sort: "nytt" }, 10),
    listEvents({ sort: "nytt" }, 10),
    listEvents({ sort: "vinsaelt", when: "manudur" }, 10),
    listEvents({ kids: true }, 10),
    listCategories(),
    listVenues(),
  ]);

  // Thin windows widen: tonight → tonight and tomorrow → the coming days; weekend → this week → this month;
  // new on sale (last 7 days) → most recently on sale, whenever that was.
  const first = pick([
    { title: "Í kvöld", href: "/vidburdir?hvenaer=ikvold", events: tonight },
    { title: "Í kvöld og á morgun", href: "/vidburdir?hvenaer=amorgun", events: [...tonight, ...tomorrow] },
    { title: "Næstu daga", href: "/vidburdir?hvenaer=vikan", events: week },
  ]);
  const second = pick([
    { title: "Um helgina", href: "/vidburdir?hvenaer=helgin", events: weekend },
    { title: "Í vikunni", href: "/vidburdir?hvenaer=vikan", events: week.filter((e) => !first.events.some((f) => f.id === e.id)) },
    { title: "Á næstunni", href: "/vidburdir?hvenaer=manudur", events: month },
  ]);
  const third = pick([
    { title: "Nýtt í sölu", href: "/vidburdir?nytt=1", events: fresh },
    { title: "Nýlega komið í sölu", href: "/vidburdir?rodun=nytt", events: recentlyOnSale },
  ]);

  return (
    <Container>
      <section className="pt-8 sm:pt-14" aria-labelledby="hero-title">
        <h1 id="hero-title" className="max-w-3xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
          Hvað er að gerast<span className="text-accent">?</span>
        </h1>
        <p className="mt-3 max-w-xl text-muted sm:text-lg">Allir viðburðir á Íslandi á einum stað, frá tónleikum til námskeiða.</p>
        <SearchForm className="mt-6 max-w-xl md:hidden" />
        <nav aria-label="Flýtileiðir" className="rail -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          {QUICK.map((q) => (
            <Chip key={q.href} href={q.href}>
              {q.label}
            </Chip>
          ))}
        </nav>
      </section>

      <EventRail
        title={first.title}
        href={first.href}
        events={first.events}
        priority
        empty={
          <p className="text-muted">
            Ekkert meira á dagskrá í kvöld.{" "}
            <Link href="/vidburdir?hvenaer=amorgun" className="font-semibold text-accent hover:underline">
              Sjáðu hvað er á morgun
            </Link>
          </p>
        }
      />
      <EventRail title={second.title} href={second.href} events={second.events} />
      <EventRail title={third.title} href={third.href} events={third.events} />
      <EventRail title="Vinsælt" href="/vidburdir?rodun=vinsaelt" events={popular} />

      <section aria-labelledby="flokkar" className="mt-12">
        <SectionHeader id="flokkar" title="Flokkar" href="/flokkar" />
        <Rail label="Flokkar">
          {categories.map((c) => (
            <li key={c.id} className="w-[42%] shrink-0 sm:w-[200px]">
              <CategoryTile category={c} sizes="(min-width: 640px) 200px, 42vw" />
            </li>
          ))}
        </Rail>
      </section>

      <EventRail title="Fyrir börn" href="/vidburdir?born=1" events={kids} />

      <section aria-labelledby="stadir" className="mt-12">
        <SectionHeader id="stadir" title="Staðir" href="/stadir" />
        <Rail label="Staðir">
          {venues.slice(0, 12).map((v) => (
            <li key={v.id} className="w-[42%] shrink-0 sm:w-[200px]">
              <VenueTile venue={v} sizes="(min-width: 640px) 200px, 42vw" />
            </li>
          ))}
        </Rail>
      </section>
    </Container>
  );
}
