import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { Link } from "@/components/lang";
import { Container, PageTitle } from "@/components/ui";
import { formatNumericDate } from "@/lib/format";
import { toLang } from "@/lib/i18n";
import { alternates } from "@/lib/seo";
import { slugForStay } from "@/lib/stay-slug";
import { ChipRow } from "@/components/chip-row";
import { placeName, rankAreas } from "@/lib/place-name";
import { stayLine, staySnapshot } from "@/lib/stays";

export const revalidate = 3600;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: lang === "en" ? "Stays" : "Gisting",
    description: lang === "en" ? "Hotels and guest houses in Iceland that publish their own website." : "Hótel og gistiheimili á Íslandi sem birta eigin vef.",
    alternates: alternates("/gisting", lang),
  };
}

export default async function StaysPage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const en = lang === "en";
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
      <PageTitle sub={en ? "Hotels and guest houses from OpenStreetMap that publish their own website. No prices or availability are listed." : "Hótel og gistiheimili úr OpenStreetMap sem birta eigin vef. Ekkert verð og ekkert framboð er birt."}>
        {en ? "Stays" : "Gisting"}
      </PageTitle>
      <p className="mt-3 text-sm text-ink-2">
        {en ? "Data" : "Gögn"} ©{" "}
        <a className="underline" href="https://www.openstreetmap.org/copyright" rel="noopener noreferrer">
          OpenStreetMap contributors
        </a>
        , ODbL. {formatNumericDate(staySnapshot.extracted)}.
      </p>
      <ChipRow label={en ? "Area" : "Svæði"}>
        {cities.map((city) => (
          <Link key={city} href={`/gisting?svaedi=${encodeURIComponent(city)}`} className={`inline-flex h-12 shrink-0 items-center rounded-sm border px-3 text-sm font-semibold ${placeName(area) === city ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{city}</Link>
        ))}
        <Link href="/gisting?svaedi=allt" className={`inline-flex h-12 shrink-0 items-center rounded-sm border px-3 text-sm font-semibold ${area === "allt" ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{en ? "All areas" : "Öll svæði"}</Link>
      </ChipRow>
      {places.length === 0 ? (
        <p className="mt-6">{en ? "No stay is listed for that town." : "Engin gisting er skráð á þeim stað."} <Link href="/gisting" className="font-semibold underline">{en ? "Show every stay" : "Sýna alla gistingu"}</Link></p>
      ) : (
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {places.map((place) => {
          const slug = slugForStay(place);
          return (
          <li key={place.id} className="border border-line p-4">
            <p className="font-semibold">{place.name.replaceAll("—", ", ").replaceAll("–", ", ")}</p>
            <p className="mt-1 text-sm text-ink-2">{stayLine(place, lang)}</p>
            <div className="mt-2 flex flex-col items-start">
              {slug ? <Link className="inline-flex h-12 items-center font-semibold underline" href={`/gisting/${slug}`}>{en ? "Stay page" : "Síða gististaðar"}</Link> : null}
              <a className="inline-flex h-12 items-center font-semibold underline" href={place.website} rel="noopener noreferrer">
                {en ? "Own website" : "Eigin vefur"}
              </a>
            </div>
          </li>
          );
        })}
      </ul>
      )}
    </Container>
  );
}
