import type { Metadata } from "next";
import { LazyMap, type MapPoint } from "@/components/map";
import { VenueTile } from "@/components/tiles";
import { Container, PageTitle } from "@/components/ui";
import { localize, t, toLang } from "@/lib/i18n";
import { alternates } from "@/lib/seo";
import { listVenues } from "@/server/data/places";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: t(lang).nav.venues,
    description:
      lang === "en"
        ? "Concert halls, theatres, bars, museums and sports halls around Iceland, with everything on their programme."
        : "Tónleikahús, leikhús, barir, söfn og íþróttahús um allt land, með öllu sem er á dagskrá.",
    alternates: alternates("/stadir", lang),
  };
}

export default async function VenuesPage({ params }: Props) {
  const lang = toLang((await params).lang);
  const s = t(lang);
  const venues = await listVenues();
  const points: MapPoint[] = [];
  for (const v of venues) {
    if (v.lat == null || v.lng == null) continue;
    points.push({ id: v.id, lat: v.lat, lng: v.lng, title: v.name, lines: [[v.city, s.eventsCount(v.upcomingCount)].filter(Boolean).join(" · ")], href: localize(`/stadir/${v.slug}`, lang) });
  }

  return (
    <Container>
      <PageTitle sub={lang === "en" ? "Every venue holding events, the busiest first." : "Allir staðir sem halda viðburði, þeir með flest á dagskrá fyrst."}>{s.nav.venues}</PageTitle>
      <div className="h-72 overflow-hidden rounded-2xl border border-border sm:h-96">
        <LazyMap points={points} className="h-full w-full" />
      </div>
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
