import type { Metadata } from "next";
import { ButtonLink, Container, PageTitle } from "@/components/ui";
import { Link } from "@/components/lang";
import { toLang } from "@/lib/i18n";
import { alternates } from "@/lib/seo";
import { listVenues } from "@/server/data/places";
import { arvoConciergeEnabled, searchArvo } from "@/server/partners/arvo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const HALL = /salur|höll|holl/i;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: lang === "en" ? "Halls and meeting rooms" : "Veislusalir og fundarherbergi",
    description: lang === "en" ? "Halls and meeting rooms. A price appears only when the source states one." : "Veislusalir og fundarherbergi. Verð sést aðeins þegar heimildin nefnir það.",
    alternates: alternates("/salir", lang),
    robots: { index: false, follow: true },
  };
}

export default async function HallsPage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const en = lang === "en";
  const raw = (await searchParams).svaedi;
  const area = Array.isArray(raw) ? raw[0] : raw;
  const partner = arvoConciergeEnabled() ? await searchArvo({ category: "venue", limit: 20 }).catch(() => []) : [];
  const halls = (await listVenues()).filter((venue) => HALL.test(venue.name) && !/bíó|bio/i.test(venue.name) && (!area || venue.city === area));
  const cities = [...new Set((await listVenues()).filter((venue) => HALL.test(venue.name) && !/bíó|bio/i.test(venue.name)).map((venue) => venue.city).filter((city): city is string => Boolean(city)))];
  return (
    <Container>
      <PageTitle sub={en ? "Published halls and venues. A price appears only when the source states one. Availability is not shown." : "Birtir salir og hallir. Verð sést aðeins þegar heimildin nefnir það. Framboð er ekki birt."}>
        {en ? "Halls and meeting rooms" : "Veislusalir og fundarherbergi"}
      </PageTitle>
      <nav aria-label={en ? "Area" : "Svæði"} className="mt-4 flex flex-wrap gap-2">
        <Link href="/salir" className={`inline-flex h-12 items-center rounded-sm border px-3 text-sm font-semibold ${!area ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{en ? "All areas" : "Öll svæði"}</Link>
        {cities.map((city) => (
          <Link key={city} href={`/salir?svaedi=${encodeURIComponent(city)}`} className={`inline-flex h-12 items-center rounded-sm border px-3 text-sm font-semibold ${area === city ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{city}</Link>
        ))}
      </nav>
      {halls.length === 0 && partner.length === 0 ? (
        <div className="mt-6">
          <p>{en ? "No hall is listed for that area." : "Enginn salur er skráður á því svæði."}</p>
          <ButtonLink href="/stadir" variant="primary" className="mt-4">{en ? "See venues" : "Sjá staði"}</ButtonLink>
        </div>
      ) : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {halls.map((venue) => (
            <li key={venue.slug} className="border border-line p-4">
              <p className="font-semibold">{venue.name}</p>
              {venue.city ? <p className="mt-1 text-sm text-ink-2">{venue.city}</p> : null}
              <Link className="mt-2 inline-flex h-12 items-center font-semibold underline" href={`/stadir/${venue.slug}`}>{en ? "Venue page" : "Síða staðarins"}</Link>
            </li>
          ))}
          {partner.map((venue) => (
            <li key={venue.key} className="border border-line p-4">
              <p className="font-semibold">{venue.name}</p>
              {venue.town ? <p className="mt-1 text-sm text-ink-2">{venue.town}</p> : null}
              {venue.priceFrom ? <p className="mt-1 text-sm">{en ? `From ISK ${venue.priceFrom.toLocaleString("en-IS")}` : `Frá ${venue.priceFrom.toLocaleString("is-IS")} kr.`}</p> : null}
              {venue.profileUrl ? <a className="mt-2 inline-flex h-12 items-center font-semibold underline" href={venue.profileUrl} rel="noopener noreferrer">{en ? "Venue page" : "Síða staðarins"}</a> : null}
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
