import type { Metadata } from "next";
import { PatternFallback } from "@/components/cards/pattern-fallback";
import { StoredImage } from "@/components/cards/stored-image";
import { ButtonLink, Container, PageTitle } from "@/components/ui";
import { Link } from "@/components/lang";
import { formatKr } from "@/lib/format";
import { t, toLang } from "@/lib/i18n";
import { ChipRow } from "@/components/chip-row";
import { displayName, placeName, rankAreas } from "@/lib/place-name";
import { alternates, openGraph } from "@/lib/seo";
import { listVenues } from "@/server/data/places";
import { arvoConciergeEnabled, searchArvo } from "@/server/partners/arvo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const HALL = /salur|höll|holl/i;

/** Stored coordinates for Sykursalurinn reverse to Reykjavík. Other missing towns stay blank. */
function hallCity(slug: string, city: string | null): string | null {
  if (city) return placeName(city);
  if (slug === "sykursalurinn") return "Reykjavík";
  return null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: lang === "en" ? "Halls and venues" : "Salir og hallir",
    description: lang === "en" ? "Published halls and venues. A price appears only when the source states one." : "Birtir salir og hallir. Verð sést aðeins þegar heimildin nefnir það.",
    alternates: alternates("/salir", lang), openGraph: openGraph({ path: "/salir", lang }),
    robots: { index: false, follow: true },
  };
}

export default async function HallsPage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const en = lang === "en";
  const raw = (await searchParams).svaedi;
  const area = Array.isArray(raw) ? raw[0] : raw;
  const partner = arvoConciergeEnabled() ? await searchArvo({ category: "venue", limit: 20 }).catch(() => []) : [];
  const all = (await listVenues()).filter((venue) => HALL.test(venue.name) && !/bíó|bio/i.test(venue.name));
  const halls = all.filter((venue) => !area || hallCity(venue.slug, venue.city) === placeName(area));
  const cities = rankAreas(all.map((venue) => hallCity(venue.slug, venue.city)));
  return (
    <Container>
      <PageTitle sub={en ? "Published halls and venues. A price appears only when the source states one. Availability is not shown." : "Birtir salir og hallir. Verð sést aðeins þegar heimildin nefnir það. Framboð er ekki birt."}>
        {en ? "Halls and venues" : "Salir og hallir"}
      </PageTitle>
      <ChipRow label={en ? "Area" : "Svæði"}>
        {cities.map((city) => (
          <Link key={city} href={`/salir?svaedi=${encodeURIComponent(city)}`} className={`inline-flex h-12 items-center rounded-sm border px-3 text-sm font-semibold ${placeName(area) === city ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{city}          </Link>
        ))}
        <Link href="/salir" className={`inline-flex h-12 shrink-0 items-center rounded-sm border px-3 text-sm font-semibold ${!area ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{en ? "All areas" : "Öll svæði"}</Link>
      </ChipRow>
      {halls.length === 0 && partner.length === 0 ? (
        <div className="mt-6">
          <p>{en ? "No hall is listed for that area." : "Enginn salur er skráður á því svæði."}</p>
          <ButtonLink href="/stadir" variant="primary" className="mt-4">{en ? "See venues" : "Sjá staði"}</ButtonLink>
        </div>
      ) : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {halls.map((venue) => {
            const city = hallCity(venue.slug, venue.city);
            return (
              <li key={venue.slug} className="border border-line p-4">
                <div className="relative mb-3 h-28 overflow-hidden bg-paper-3">
                  {venue.picture ? <StoredImage picture={venue.picture} sizes="(min-width: 640px) 50vw, 100vw" /> : <PatternFallback category="tonlist" />}
                </div>
                <p className="font-semibold">{displayName(venue.name)}</p>
                <p className="mt-1 text-sm text-ink-2">{[city, venue.upcomingCount ? (en ? `${venue.upcomingCount} upcoming` : `${venue.upcomingCount} á dagskrá`) : null].filter(Boolean).join(" · ")}</p>
                <Link className="mt-2 inline-flex h-12 items-center font-semibold underline" href={`/stadir/${venue.slug}`}>{en ? "Venue page" : "Síða staðarins"}</Link>
              </li>
            );
          })}
          {partner.map((venue) => (
            <li key={venue.key} className="border border-line p-4">
              <p className="font-semibold">{displayName(venue.name)}</p>
              {venue.town ? <p className="mt-1 text-sm text-ink-2">{placeName(venue.town)}</p> : null}
              {venue.priceFrom ? <p className="mt-1 text-sm">{t(lang).priceFrom(formatKr(venue.priceFrom, lang))}</p> : null}
              {venue.profileUrl ? <a className="mt-2 inline-flex h-12 items-center font-semibold underline" href={venue.profileUrl} rel="noopener noreferrer">{en ? "Venue page" : "Síða staðarins"}</a> : null}
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
