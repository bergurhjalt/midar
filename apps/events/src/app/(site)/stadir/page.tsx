import type { Metadata } from "next";
import { LazyMap, type MapPoint } from "@/components/map";
import { VenueTile } from "@/components/tiles";
import { Container, PageTitle } from "@/components/ui";
import { plural } from "@/lib/format";
import { listVenues } from "@/server/data/places";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Staðir",
  description: "Tónleikahús, leikhús, barir, söfn og íþróttahús um allt land, með öllu sem er á dagskrá.",
  alternates: { canonical: "/stadir" },
};

export default async function VenuesPage() {
  const venues = await listVenues();
  const points: MapPoint[] = [];
  for (const v of venues) {
    if (v.lat == null || v.lng == null) continue;
    const count = v.upcomingCount ? `${v.upcomingCount} ${plural(v.upcomingCount, "viðburður", "viðburðir")}` : "Ekkert á dagskrá";
    points.push({ id: v.id, lat: v.lat, lng: v.lng, title: v.name, lines: [[v.city, count].filter(Boolean).join(" · ")], href: `/stadir/${v.slug}` });
  }

  return (
    <Container>
      <PageTitle sub="Allir staðir sem halda viðburði, þeir með flest á dagskrá fyrst.">Staðir</PageTitle>
      <div className="h-72 overflow-hidden rounded-2xl border border-border sm:h-96">
        <LazyMap points={points} className="h-full w-full" />
      </div>
      <ul className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {venues.map((v) => (
          <li key={v.id}>
            <VenueTile venue={v} sizes="(min-width: 1024px) 270px, (min-width: 640px) 33vw, 50vw" />
          </li>
        ))}
      </ul>
    </Container>
  );
}
