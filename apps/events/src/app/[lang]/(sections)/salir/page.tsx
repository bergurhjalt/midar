import type { Metadata } from "next";
import { PlaceCard } from "@/components/cards/place-card";
import { ButtonLink, Container, PageTitle } from "@/components/ui";
import { Link } from "@/components/lang";
import { formatKr } from "@/lib/format";
import { t, toLang } from "@/lib/i18n";
import { ChipRow } from "@/components/chip-row";
import { displayName, placeName, rankAreas } from "@/lib/place-name";
import { alternates, openGraph } from "@/lib/seo";
import { listVenues } from "@/server/data/places";
import { arvoConciergeEnabled, searchArvo } from "@/server/partners/arvo";
import { say } from "@/lib/say";

export const revalidate = 300;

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
    title: say(lang, "Salir og hallir á Íslandi: birtir staðir og verð", "Halls and venues in Iceland: published places"),
    description: say(lang, "Birtir salir og hallir. Verð sést aðeins þegar heimildin nefnir það.", "Published halls and venues. A price appears only when the source states one."),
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
      <PageTitle sub={say(lang, "Birtir salir og hallir. Verð sést aðeins þegar heimildin nefnir það. Framboð er ekki birt.", "Published halls and venues. A price appears only when the source states one. Availability is not shown.")}>
        {say(lang, "Salir og hallir", "Halls and venues")}
      </PageTitle>
      <ChipRow label={say(lang, "Svæði", "Area")}>
        {cities.map((city) => (
          <Link key={city} href={`/salir?svaedi=${encodeURIComponent(city)}`} className={`inline-flex h-12 items-center rounded-sm border px-3 text-sm font-semibold ${placeName(area) === city ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{city}          </Link>
        ))}
        <Link href="/salir" className={`inline-flex h-12 shrink-0 items-center rounded-sm border px-3 text-sm font-semibold ${!area ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{say(lang, "Öll svæði", "All areas")}</Link>
      </ChipRow>
      {halls.length === 0 && partner.length === 0 ? (
        <div className="mt-6">
          <p>{say(lang, "Enginn salur er skráður á því svæði.", "No hall is listed for that area.")}</p>
          <ButtonLink href="/stadir" variant="primary" className="mt-4">{say(lang, "Sjá staði", "See venues")}</ButtonLink>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {halls.map((venue) => {
            const city = hallCity(venue.slug, venue.city);
            // A hall picture is often its logo: shown whole on 16:9, never cut by a banner crop.
            const logo = Boolean(venue.picture && /logo|merki/i.test(venue.picture.sourceUrl ?? ""));
            return (
              <li key={venue.slug}>
                <PlaceCard
                  href={`/stadir/${venue.slug}`}
                  lang={lang}
                  title={displayName(venue.name)}
                  lines={[[city, venue.upcomingCount ? (en ? `${venue.upcomingCount} upcoming` : `${venue.upcomingCount} á dagskrá`) : null].filter(Boolean).join(" · ")]}
                  picture={venue.picture}
                  fit={logo || (venue.picture?.width ?? 0) < (venue.picture?.height ?? 0) ? "contain" : "cover"}
                  poster={{ category: "tonlist", line: city }}
                  card="hall"
                />
              </li>
            );
          })}
          {partner.map((venue) => (
            <li key={venue.key}>
              {venue.profileUrl ? (
                <PlaceCard
                  href={venue.profileUrl}
                  external
                  lang={lang}
                  title={displayName(venue.name)}
                  lines={[venue.town ? placeName(venue.town) : null, venue.priceFrom ? t(lang).priceFrom(formatKr(venue.priceFrom, lang)) : null]}
                  poster={{ category: "tonlist", line: venue.town ? placeName(venue.town) : null }}
                  card="hall"
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
