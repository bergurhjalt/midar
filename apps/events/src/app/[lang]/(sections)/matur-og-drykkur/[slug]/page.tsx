import { safeLinkHref } from "@/lib/safe-url";
import type { Metadata } from "next";
import { ExternalLink } from "@/components/external-link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/json-ld";
import { BookingButton } from "@/components/booking-button";
import { ImageCredit } from "@/components/cards/image-credit";
import { StoredImage } from "@/components/cards/stored-image";
import { MapBar } from "@/components/map-bar";
import { Link } from "@/components/lang";
import { Container, PageTitle } from "@/components/ui";
import { bookingAction } from "@/lib/booking";
import { formatOpeningHours } from "@/lib/opening-hours";
import { localize, toLang } from "@/lib/i18n";
import { absoluteUrl } from "@/lib/site";
import { restaurantLine, restaurantSnapshot } from "@/lib/restaurants";
import { committedPhoto } from "@/lib/venue-photos";
import { restaurantBySlug, restaurantSlugMap, slugForRestaurant } from "@/lib/restaurant-slug";
import { absoluteImage, alternates, buildDescription, fitTitle, openGraph } from "@/lib/seo";
import { formatTime } from "@/lib/time";
import { searchEvents } from "@/server/data/events";

export const revalidate = 3600;

type Props = { params: Promise<{ lang: string; slug: string }> };

export function generateStaticParams() {
  return [...restaurantSlugMap().keys()].map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const place = restaurantBySlug(slug);
  if (!place) return { title: lang === "en" ? "Restaurant not found" : "Staður fannst ekki" };
  const en = lang === "en";
  const line = restaurantLine(place, lang);
  const [kind] = line.split(" · ");
  const town = place.city && !/^\d+\s+staðsetningar$/i.test(place.city) ? place.city : null;
  const locations = restaurantLine(place, lang).split(" · ").find((part) => /locations?$|staðsetning/.test(part)) ?? null;
  const title = fitTitle([place.name, kind?.toLocaleLowerCase(en ? "en-GB" : "is-IS"), town, locations, place.street && !locations ? place.street : null, en ? "food and drink" : "matur og drykkur"], lang);
  const hours = formatOpeningHours(place.openingHours, lang);
  const action = bookingAction(place);
  const description = buildDescription([
    `${place.name}: ${line}.`,
    hours ? `${en ? "Opening hours" : "Opnunartími"}: ${hours}.` : null,
    action?.kind === "book" ? `${en ? action.labelEn : action.labelIs}.` : null,
    en ? "Events nearby tonight are listed on the page." : "Viðburðir í nágrenninu í kvöld eru á síðunni.",
  ]);
  const path = `/matur-og-drykkur/${slug}`;
  return { title, description, alternates: alternates(path, lang), openGraph: openGraph({ path, lang, title, description, image: restaurantPhoto(place)?.variants.at(-1)?.url }) };
}

/** The restaurant’s own photo from its booking page, else a committed licensed photo. */
function restaurantPhoto(place: NonNullable<ReturnType<typeof restaurantBySlug>>) {
  return place.image
    ? { variants: [{ url: place.image, w: 960, h: 540 }], width: 960, height: 540, dominant: null, sourceUrl: place.imageSource ?? place.bookingUrl ?? place.website, origin: "restaurant", license: null, credit: `${place.name} / ${place.bookingProvider === "noona" ? "noona.is" : "dineout.is"}`, creditUrl: place.imageSource ?? null }
    : committedPhoto(place.name);
}

function km(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const toRad = (n: number) => (n * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export default async function RestaurantPage({ params }: Props) {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const place = restaurantBySlug(slug);
  if (!place) notFound();
  const action = bookingAction(place);
  const en = lang === "en";
  const hours = formatOpeningHours(place.openingHours, lang);
  const photo = place.image ? { variants: [{ url: place.image, w: 960, h: 540 }], width: 960, height: 540, dominant: null, sourceUrl: place.imageSource ?? place.bookingUrl ?? place.website, origin: "restaurant", license: null, credit: `${place.name} / ${place.bookingProvider === "noona" ? "noona.is" : "dineout.is"}`, creditUrl: safeLinkHref(place.imageSource) } : committedPhoto(place.name);
  const nearbyPlaces = restaurantSnapshot.places
    .filter((other) => other.website !== place.website && other.lat != null && other.lon != null && place.lat != null && place.lon != null)
    .map((other) => ({ other, distance: km(place.lat!, place.lon!, other.lat!, other.lon!) }))
    .filter((row) => row.distance <= 1.5 && (row.other.city ?? "") === (place.city ?? ""))
    .sort((a, b) => Number(Boolean(bookingAction(b.other)?.kind === "book")) - Number(Boolean(bookingAction(a.other)?.kind === "book")) || a.distance - b.distance)
    .slice(0, 4);
  let tonight: { slug: string; title: string; nextStart: Date; venueName: string | null }[];
  try {
    const result = await searchEvents({ when: "ikvold", city: place.city ?? undefined, sort: "dags", page: 1, limit: 12 });
    tonight = result.items
      .filter((item) => item.lat != null && item.lng != null && place.lat != null && place.lon != null && km(place.lat, place.lon, item.lat, item.lng) <= 2)
      .slice(0, 4)
      .map((item) => ({ slug: item.slug, title: item.title, nextStart: item.nextStart, venueName: item.venueName }));
  } catch {
    tonight = [];
  }

  return (
    <Container className="pb-8">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Restaurant",
            name: place.name,
            url: absoluteUrl(localize(`/matur-og-drykkur/${slug}`, lang)),
            image: absoluteImage(photo?.variants.at(-1)?.url),
            address: { "@type": "PostalAddress", streetAddress: [place.street, place.housenumber].filter(Boolean).join(" ") || undefined, postalCode: place.postcode ?? undefined, addressLocality: place.city ?? undefined, addressCountry: "IS" },
            geo: place.lat != null && place.lon != null ? { "@type": "GeoCoordinates", latitude: place.lat, longitude: place.lon } : undefined,
            servesCuisine: place.cuisine ?? undefined,
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: lang === "en" ? "Food and drink" : "Matur og drykkur", item: absoluteUrl(localize("/matur-og-drykkur", lang)) },
              { "@type": "ListItem", position: 2, name: place.name, item: absoluteUrl(localize(`/matur-og-drykkur/${slug}`, lang)) },
            ],
          },
        ]}
      />
      <nav aria-label={en ? "Breadcrumb" : "Slóð"} className="mt-4 text-sm text-ink-2">
        <Link href="/matur-og-drykkur" className="inline-flex min-h-12 items-center hover:underline">{en ? "Food and drink" : "Matur og drykkur"}</Link>
        {" / "}
        <span>{place.name}</span>
      </nav>
      {/* No picture, no banner: the page starts with the name. */}
      {photo ? (
        <figure className="mt-2">
          <div className="relative aspect-[16/9] overflow-hidden rounded-md bg-paper-3 sm:aspect-[16/7]">
            <StoredImage picture={photo} alt="" sizes="(min-width: 1200px) 1136px, 100vw" priority targetWidth={960} />
          </div>
          <figcaption>
            <ImageCredit text={photo.credit} href={photo.creditUrl} lang={lang} variant="caption" />
          </figcaption>
        </figure>
      ) : null}
      <PageTitle sub={restaurantLine(place, lang)}>{place.name}</PageTitle>
      {hours ? <p className="mt-3 text-ink-2">{hours}</p> : null}
      <div className="mt-6 hidden sm:block">
        <BookingButton action={action} lang={lang} />
      </div>

      {place.lat != null && place.lon != null ? (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">{en ? "Where it is" : "Hvar staðurinn er"}</h2>
          <MapBar lat={place.lat} lng={place.lon} address={restaurantLine(place, lang).split(" · ").slice(1).join(" · ") || place.name} lang={lang} className="mt-3" />
        </section>
      ) : null}

      {tonight.length ? (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">{en ? "Nearby tonight" : "Nálægt í kvöld"}</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {tonight.map((item) => (
              <li key={item.slug} className="py-1">
                <Link href={`/vidburdir/${item.slug}`} className="flex min-h-12 items-center justify-between gap-3 py-3">
                  <span className="font-semibold">{item.title}</span>
                  <span className="text-sm text-ink-2">
                    {formatTime(item.nextStart, lang)}
                    {item.venueName ? ` · ${item.venueName}` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {nearbyPlaces.length ? (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">{en ? "Other places nearby" : "Aðrir staðir nálægt"}</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {nearbyPlaces.map(({ other }) => {
              const otherSlug = slugForRestaurant(other);
              const otherAction = bookingAction(other);
              return (
                <li key={other.website} className="rounded-md border border-line bg-paper-2 p-4">
                  {otherSlug ? (
                    <Link href={`/matur-og-drykkur/${otherSlug}`} className="inline-flex min-h-12 min-w-12 items-center font-semibold underline">
                      {other.name}
                    </Link>
                  ) : (
                    <p className="font-semibold">{other.name}</p>
                  )}
                  <div className="mt-3">
                    <BookingButton action={otherAction} lang={lang} variant="quiet" />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <p className="mt-8 text-xs text-ink-2">
        {en ? "Place facts from " : "Staðreyndir um staðinn frá "}
        <ExternalLink lang={lang} className="underline" href="https://www.openstreetmap.org/copyright">
          OpenStreetMap
        </ExternalLink>
        , ODbL.
      </p>

      {action ? (
        <>
          <style>{`@media (max-width: 639px) { footer { padding-bottom: calc(10rem + env(safe-area-inset-bottom)); } }`}</style>
          <div className="h-28 sm:hidden" aria-hidden />
          <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-paper p-3 sm:hidden">
            <BookingButton action={action} lang={lang} className="w-full" />
          </div>
        </>
      ) : null}
    </Container>
  );
}
