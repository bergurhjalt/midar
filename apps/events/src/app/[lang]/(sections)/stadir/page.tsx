import type { Metadata } from "next";
import { LazyMap, type MapPoint } from "@/components/map";
import { VenueTile } from "@/components/tiles";
import { Chip, Container, PageTitle } from "@/components/ui";
import { localize, t, toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { listRegions, listVenues } from "@/server/data/places";
import { say } from "@/lib/say";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: say(lang, "Staðir: tónleikahús, leikhús og söfn á Íslandi", "Venues: halls, theatres and museums in Iceland"),
    description:
      lang === "en"
        ? "Concert halls, theatres, bars, museums and sports halls around Iceland, with everything on their programme. Open a venue for its dates."
        : "Tónleikahús, leikhús, barir, söfn og íþróttahús um allt land, með öllu sem er á dagskrá. Opnaðu stað til að sjá dagskrá hans.",
    alternates: alternates("/stadir", lang), openGraph: openGraph({ path: "/stadir", lang }),
  };
}

export default async function VenuesPage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const s = t(lang);
  const sp = await searchParams;
  const region = Array.isArray(sp.svaedi) ? sp.svaedi[0] : sp.svaedi;
  const [all, regions] = await Promise.all([listVenues(), listRegions(lang)]);
  const venues = region ? all.filter((v) => v.region === region) : all;
  const points: MapPoint[] = [];
  for (const v of venues) {
    if (v.lat == null || v.lng == null) continue;
    points.push({ id: v.id, lat: v.lat, lng: v.lng, title: v.name, lines: [[v.city, s.eventsCount(v.upcomingCount)].filter(Boolean).join(" · ")], href: localize(`/stadir/${v.slug}`, lang) });
  }

  return (
    <Container>
      <PageTitle sub={say(lang, "Allir staðir sem halda viðburði, þeir með flest á dagskrá fyrst.", "Every venue holding events, the busiest first.")}>{s.nav.venues}</PageTitle>
      <nav aria-label={s.filters.region} className="rail -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        <Chip href="/stadir" active={!region}>
          {s.filters.anyRegion}
        </Chip>
        {regions.map((r) => (
          <Chip key={r.slug} href={`/stadir?svaedi=${r.slug}`} active={region === r.slug}>
            {r.name}
          </Chip>
        ))}
      </nav>
      <LazyMap points={points} frameClassName="h-72 sm:h-96" summary={lang === "en" ? `${points.length} venues on the map` : `${points.length} staðir á korti`} />
      <ul className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {venues.map((v) => (
          <li key={v.id}>
            <VenueTile venue={v} lang={lang} sizes="(min-width: 1024px) 270px, (min-width: 640px) 33vw, 50vw" />
          </li>
        ))}
      </ul>
    </Container>
  );
}
