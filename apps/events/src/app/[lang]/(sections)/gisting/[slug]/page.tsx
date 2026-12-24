import type { Metadata } from "next";
import { ExternalLink } from "@/components/external-link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/json-ld";
import { Link } from "@/components/lang";
import { Container, PageTitle } from "@/components/ui";
import { LANGS, localize, toLang } from "@/lib/i18n";
import { alternates, buildDescription, fitTitle, openGraph } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { listedStaySlugs, slugForStay, stayBySlug } from "@/lib/stay-slug";
import { placeName } from "@/lib/place-name";
import { stayLine, staySnapshot } from "@/lib/stays";
import { say } from "@/lib/say";

export const revalidate = 3600;

type Props = { params: Promise<{ lang: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const en = lang === "en";
  const place = stayBySlug(slug);
  if (!place) return { title: say(lang, "Gisting fannst ekki", "Stay not found") };
  const name = place.name.replaceAll("—", ", ").replaceAll("–", ", ");
  const line = stayLine(place, lang);
  const [kind] = line.split(" · ");
  const title = fitTitle([name, kind?.toLocaleLowerCase(en ? "en-GB" : "is-IS"), place.city]);
  const description = buildDescription([
    `${name}: ${line}.`,
    place.phone ? `${say(lang, "Sími", "Phone")} ${place.phone}.` : null,
    say(lang, "Herbergi eru ekki bókuð hér: síðan vísar á vef staðarins.", "Rooms are not booked here: the page links to the place’s own website."),
    staySnapshot.places.some((other) => other.id !== place.id && other.city && other.city === place.city) ? (en ? `Other places to stay in ${place.city} are listed on the page.` : `Aðrir gististaðir í sama bæ eru á síðunni.`) : null,
  ]);
  const path = `/gisting/${slug}`;
  return { title, description, alternates: alternates(path, lang), openGraph: openGraph({ path, lang, title, description }) };
}

export default async function StayPage({ params }: Props) {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const place = stayBySlug(slug);
  if (!place) notFound();
  const nearby = staySnapshot.places.filter((other) => other.id !== place.id && other.city && other.city === place.city).slice(0, 4);
  return (
    <Container className="pb-8">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "LodgingBusiness",
            name: place.name,
            url: absoluteUrl(localize(`/gisting/${slug}`, lang)),
            address: { "@type": "PostalAddress", streetAddress: [place.street, place.housenumber].filter(Boolean).join(" ") || undefined, postalCode: place.postcode ?? undefined, addressLocality: place.city ?? undefined, addressCountry: "IS" },
            geo: place.lat != null && place.lon != null ? { "@type": "GeoCoordinates", latitude: place.lat, longitude: place.lon } : undefined,
            telephone: place.phone ?? undefined,
            sameAs: place.website || undefined,
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: say(lang, "Gisting", "Stays"), item: absoluteUrl(localize("/gisting", lang)) },
              { "@type": "ListItem", position: 2, name: place.name, item: absoluteUrl(localize(`/gisting/${slug}`, lang)) },
            ],
          },
        ]}
      />
      <nav aria-label={say(lang, "Slóð", "Breadcrumb")} className="mt-4 text-sm text-ink-2">
        <Link href="/gisting" className="inline-flex min-h-12 items-center hover:underline">{say(lang, "Gisting", "Stays")}</Link>
        {" / "}
        <span>{place.name}</span>
      </nav>
      <PageTitle sub={stayLine(place, lang)}>{place.name.replaceAll("—", ", ").replaceAll("–", ", ")}</PageTitle>
      <dl className="mt-4 grid gap-2 text-sm">
        {placeName(place.city) ? <div><dt className="font-semibold">{say(lang, "Staður", "Town")}</dt><dd>{placeName(place.city)}</dd></div> : null}
        {place.phone ? <div><dt className="font-semibold">{say(lang, "Sími", "Phone")}</dt><dd>{place.phone}</dd></div> : null}
      </dl>
      <p className="mt-6">
        <ExternalLink lang={lang} className="inline-flex h-12 items-center rounded-sm bg-red px-5 font-semibold text-red-ink" href={place.website}>
          {say(lang, "Opna vef staðarins", "Open the website")}
        </ExternalLink>
      </p>
      {nearby.length ? (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">{say(lang, "Nálægt", "Nearby")}</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {nearby.map((other) => {
              const otherSlug = slugForStay(other);
              return (
                <li key={other.id} className="rounded-md border border-line bg-paper-2 p-4">
                  {otherSlug ? <Link href={`/gisting/${otherSlug}`} className="inline-flex min-h-12 items-center font-semibold underline">{other.name}</Link> : <p className="font-semibold">{other.name}</p>}
                  <p className="text-sm text-ink-2">{stayLine(other, lang)}</p>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </Container>
  );
}

export function generateStaticParams() {
  return listedStaySlugs().flatMap((slug) => LANGS.map((lang) => ({ lang, slug })));
}
