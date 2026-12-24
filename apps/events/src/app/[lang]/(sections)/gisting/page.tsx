import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { Link } from "@/components/lang";
import { Container, PageTitle } from "@/components/ui";
import { PlaceCard } from "@/components/cards/place-card";
import { ExternalLink } from "@/components/external-link";
import { formatNumericDate } from "@/lib/format";
import { toLang } from "@/lib/i18n";
import { plainDashes } from "@/lib/plain-dashes";
import { alternates, openGraph } from "@/lib/seo";
import { slugForStay } from "@/lib/stay-slug";
import { ChipRow } from "@/components/chip-row";
import { placeName, rankAreas } from "@/lib/place-name";
import { stayLine, staySnapshot } from "@/lib/stays";
import { say } from "@/lib/say";

export const revalidate = 3600;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: say(lang, "Gisting á Íslandi: hótel og gistiheimili með vef", "Stays in Iceland: hotels and guest houses listed"),
    description: lang === "en"
      ? "Hotels and guest houses in Iceland that publish their own website. Rooms are not booked here: each page links to the place’s own site."
      : "Hótel og gistiheimili á Íslandi sem birta eigin vef. Herbergi eru ekki bókuð hér: hver síða vísar á vef staðarins sjálfs.",
    alternates: alternates("/gisting", lang), openGraph: openGraph({ path: "/gisting", lang }),
  };
}

export default async function StaysPage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const raw = (await searchParams).svaedi;
  const area = (Array.isArray(raw) ? raw[0] : raw) ?? "Reykjavík";
  const places = staySnapshot.places.filter((place) => area === "allt" || placeName(place.city) === placeName(area));
  const cities = rankAreas(staySnapshot.places.map((place) => place.city), 10);
  return (
    <Container>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          itemListElement: places.slice(0, 50).map((place, index) => ({
            "@type": "ListItem",
            position: index + 1,
            item: { "@type": "LodgingBusiness", name: place.name, url: place.website },
          })),
        }}
      />
      <PageTitle sub={say(lang, "Hótel og gistiheimili úr OpenStreetMap sem birta eigin vef. Ekkert verð og ekkert framboð er birt.", "Hotels and guest houses from OpenStreetMap that publish their own website. No prices or availability are listed.")}>
        {say(lang, "Gisting", "Stays")}
      </PageTitle>
      <p className="mt-3 text-sm text-ink-2">
        {say(lang, "Gögn", "Data")} ©{" "}
        <ExternalLink lang={lang} className="underline" href="https://www.openstreetmap.org/copyright">
          OpenStreetMap contributors
        </ExternalLink>
        , ODbL. {formatNumericDate(staySnapshot.extracted)}.
      </p>
      <ChipRow label={say(lang, "Svæði", "Area")}>
        {cities.map((city) => (
          <Link key={city} href={`/gisting?svaedi=${encodeURIComponent(city)}`} className={`inline-flex h-12 shrink-0 items-center rounded-sm border px-3 text-sm font-semibold ${placeName(area) === city ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{city}</Link>
        ))}
        <Link href="/gisting?svaedi=allt" className={`inline-flex h-12 shrink-0 items-center rounded-sm border px-3 text-sm font-semibold ${area === "allt" ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{say(lang, "Öll svæði", "All areas")}</Link>
      </ChipRow>
      {places.length === 0 ? (
        <p className="mt-6">{say(lang, "Engin gisting er skráð á þeim stað.", "No stay is listed for that town.")} <Link href="/gisting" className="font-semibold underline">{say(lang, "Sýna alla gistingu", "Show every stay")}</Link></p>
      ) : (
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {places.map((place) => {
          const slug = slugForStay(place);
          return (
          <li key={place.id}>
            <PlaceCard
              href={slug ? `/gisting/${slug}` : place.website}
              external={!slug}
              lang={lang}
              title={plainDashes(place.name)}
              lines={[stayLine(place, lang)]}
              poster={{ category: "gisting", line: placeName(place.city) }}
              card="stay"
              actions={slug ? (
                <ExternalLink href={place.website} lang={lang} className="inline-flex h-12 items-center rounded-sm border border-line-strong bg-paper px-4 text-sm font-semibold hover:bg-paper-3">
                  {say(lang, "Eigin vefur", "Own website")}
                </ExternalLink>
              ) : null}
            />
          </li>
          );
        })}
      </ul>
      )}
    </Container>
  );
}
