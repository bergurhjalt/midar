import { safeLinkHref } from "@/lib/safe-url";
import type { Metadata } from "next";
import { ExternalLink } from "@/components/external-link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/json-ld";
import { BookingActionButton } from "@/components/booking-action";
import { GeneratedPoster } from "@/components/cards/generated-poster";
import { ImageCredit } from "@/components/cards/image-credit";
import { PlaceCard } from "@/components/cards/place-card";
import { StoredImage } from "@/components/cards/stored-image";
import { MapBar } from "@/components/map-bar";
import { Link } from "@/components/lang";
import { RestaurantBookingBar, RestaurantBookingPanel } from "@/components/restaurant-booking";
import { Container } from "@/components/ui";
import { bookingAction, bookingProviderOf } from "@/lib/booking";
import { formatOpeningHours, openingHoursParts } from "@/lib/opening-hours";
import { localize, toLang } from "@/lib/i18n";
import { committedRestaurant } from "@/lib/image-manifest";
import { filePicture } from "@/lib/images";
import { absoluteUrl } from "@/lib/site";
import { locationCount, locationCountLabel, restaurantLine, restaurantSnapshot, separateBookingLocations } from "@/lib/restaurants";
import { committedPhoto } from "@/lib/venue-photos";
import { listedRestaurantSlugs, restaurantBySlug, slugForRestaurant } from "@/lib/restaurant-slug";
import { absoluteImage, alternates, buildDescription, fitTitle, openGraph } from "@/lib/seo";
import { formatTime } from "@/lib/time";
import { placeName } from "@/lib/place-name";
import { searchEvents } from "@/server/data/events";
import { say } from "@/lib/say";

export const revalidate = 3600;

type Props = { params: Promise<{ lang: string; slug: string }> };

export function generateStaticParams() {
  return listedRestaurantSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const place = restaurantBySlug(slug);
  if (!place) return { title: say(lang, "Staður fannst ekki", "Restaurant not found") };
  const line = restaurantLine(place, lang);
  const [kind] = line.split(" · ");
  const town = place.city && !/^\d+\s+staðsetningar$/i.test(place.city) ? place.city : null;
  const locationTotal = locationCount(place.street) ?? locationCount(place.city);
  const locations = locationTotal ? locationCountLabel(locationTotal, lang) : null;
  const title = fitTitle([place.name, kind?.toLocaleLowerCase(lang === "zh" ? "zh-Hans" : lang === "ja" ? "ja-JP" : lang === "is" ? "is-IS" : lang === "en" ? "en-GB" : lang), town, locations, place.street && !locations ? place.street : null]);
  const hours = formatOpeningHours(place.openingHours, lang);
  const action = bookingAction(place);
  const description = buildDescription([
    `${place.name}: ${line}.`,
    hours ? `${say(lang, "Opnunartími", "Opening hours")}: ${hours}.` : null,
    action?.kind === "book" ? `${say(lang, action.labelIs, action.labelEn)}.` : null,
    say(lang, "Viðburðir í nágrenninu í kvöld eru á síðunni.", "Events nearby tonight are listed on the page."),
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
  const provider = bookingProviderOf(place);
  const locationChoices = separateBookingLocations(place);
  const hours = openingHoursParts(place.openingHours, lang);
  const photo = place.image ? { variants: [{ url: place.image, w: 960, h: 540 }], width: 960, height: 540, dominant: null, sourceUrl: place.imageSource ?? place.bookingUrl ?? place.website, origin: "restaurant", license: null, credit: `${place.name} / ${place.bookingProvider === "noona" ? "noona.is" : "dineout.is"}`, creditUrl: safeLinkHref(place.imageSource) } : committedPhoto(place.name);
  const where = restaurantLine(place, lang).split(" · ").slice(1).join(" · ") || null;
  const locationTotal = locationCount(place.street) ?? locationCount(place.city);
  const nearbyPlaces = restaurantSnapshot.places
    .filter((other) => other.website !== place.website && other.lat != null && other.lon != null && place.lat != null && place.lon != null)
    .map((other) => ({ other, distance: km(place.lat!, place.lon!, other.lat!, other.lon!) }))
    .filter((row) => row.distance <= 1.5 && (row.other.city ?? "") === (place.city ?? ""))
    .sort((a, b) => Number(Boolean(bookingAction(b.other)?.kind === "book")) - Number(Boolean(bookingAction(a.other)?.kind === "book")) || a.distance - b.distance)
    .slice(0, 4);
  let tonight: { slug: string; title: string; nextStart: Date; allDay: boolean; venueName: string | null }[];
  try {
    const result = await searchEvents({ when: "ikvold", city: place.city ?? undefined, sort: "dags", page: 1, limit: 12 });
    tonight = result.items
      .filter((item) => item.lat != null && item.lng != null && place.lat != null && place.lon != null && km(place.lat, place.lon, item.lat, item.lng) <= 2)
      .slice(0, 4)
      .map((item) => ({ slug: item.slug, title: item.title, nextStart: item.nextStart, allDay: item.allDay, venueName: item.venueName }));
  } catch {
    tonight = [];
  }

  return (
    <Container className={action ? "pb-[calc(var(--book-bar-h)+1rem)] sm:pb-8" : "pb-8"}>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Restaurant",
            name: place.name,
            url: absoluteUrl(localize(`/matur-og-drykkur/${slug}`, lang)),
            image: absoluteImage(photo?.variants.at(-1)?.url),
            address: locationTotal ? undefined : { "@type": "PostalAddress", streetAddress: [place.street, place.housenumber].filter(Boolean).join(" ") || undefined, postalCode: place.postcode ?? undefined, addressLocality: place.city ?? undefined, addressCountry: "IS" },
            geo: place.lat != null && place.lon != null ? { "@type": "GeoCoordinates", latitude: place.lat, longitude: place.lon } : undefined,
            servesCuisine: place.cuisine ?? undefined,
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: say(lang, "Matur og drykkur", "Food and drink"), item: absoluteUrl(localize("/matur-og-drykkur", lang)) },
              { "@type": "ListItem", position: 2, name: place.name, item: absoluteUrl(localize(`/matur-og-drykkur/${slug}`, lang)) },
            ],
          },
        ]}
      />
      <nav aria-label={say(lang, "Slóð", "Breadcrumb")} className="mt-4 text-sm text-ink-2">
        <Link href="/matur-og-drykkur" className="inline-flex min-h-12 items-center hover:underline">{say(lang, "Matur og drykkur", "Food and drink")}</Link>
        {" / "}
        <span>{place.name}</span>
      </nav>

      <div className="mt-2 grid gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,300px)] sm:gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
        <div>
          {photo ? (
            <figure>
              <div className="relative aspect-[3/2] overflow-hidden rounded-md bg-paper-3">
                <StoredImage picture={photo} alt="" sizes="(min-width: 1024px) 760px, (min-width: 640px) 60vw, 100vw" priority targetWidth={960} />
              </div>
              <figcaption>
                <ImageCredit text={photo.credit} href={photo.creditUrl} lang={lang} variant="caption" />
              </figcaption>
            </figure>
          ) : (
            <div className="relative aspect-[3/2] overflow-hidden rounded-md">
              <GeneratedPoster title={place.name} line={placeName(place.city)} category="matur-og-drykkur" lang={lang} />
            </div>
          )}
          <h1 lang={lang} className="plakat mt-5 max-w-full text-[clamp(2rem,8vw,4rem)] leading-[1.05] [overflow-wrap:anywhere] hyphens-auto">{place.name}</h1>
          <p className="mt-3 max-w-[65ch] text-[17px] leading-6 text-ink-2">{restaurantLine(place, lang)}</p>
          {hours ? (
            <section className="mt-4" aria-labelledby="opnunartimi">
              <h2 id="opnunartimi" className="text-sm font-semibold">
                {say(lang, "Opnunartími", "Opening hours")}
              </h2>
              <ul className="mt-2 space-y-1 font-serif text-[17px] italic leading-[22px] text-ink-2">
                {hours.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
        <div className="hidden sm:block">
          <RestaurantBookingPanel name={place.name} action={action} lang={lang} provider={provider} locationChoices={locationChoices} phone={place.phone} website={place.website} address={where} />
        </div>
      </div>

      {place.lat != null && place.lon != null ? (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">{say(lang, "Hvar staðurinn er", "Where it is")}</h2>
          <MapBar lat={place.lat} lng={place.lon} address={where || place.name} lang={lang} className="mt-3" />
        </section>
      ) : null}

      {tonight.length ? (
        <section className="mt-8">
          <h2 className="plakat text-[28px] leading-8 sm:text-[36px] sm:leading-10">{say(lang, "Nálægt í kvöld", "Nearby tonight")}</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {tonight.map((item) => (
              <li key={item.slug} className="py-1">
                <Link href={`/vidburdir/${item.slug}`} className="flex min-h-12 items-center justify-between gap-3 py-3">
                  <span className="font-semibold">{item.title}</span>
                  <span className="text-sm text-ink-2">
                    {item.allDay ? (say(lang, "Tími ÓSTAÐFEST", "Time TBC")) : formatTime(item.nextStart, lang)}
                    {item.venueName ? ` · ${item.venueName}` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {nearbyPlaces.length ? (
        <section className="mt-8" data-nearby="">
          <h2 className="plakat text-[28px] leading-8 sm:text-[36px] sm:leading-10">{say(lang, "Aðrir staðir nálægt", "Other places nearby")}</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {nearbyPlaces.map(({ other }) => {
              const otherSlug = slugForRestaurant(other);
              const otherAction = bookingAction(other);
              const otherProvider = other.bookingProvider === "dineout" ? "dineout.is" : other.bookingProvider === "noona" ? "noona.is" : null;
              const picture = filePicture(other.image ?? committedRestaurant(other.id), otherProvider ? `${other.name} / ${otherProvider}` : other.name);
              return (
                <li key={other.website}>
                  <PlaceCard
                    href={otherSlug ? `/matur-og-drykkur/${otherSlug}` : other.website}
                    external={!otherSlug}
                    lang={lang}
                    title={other.name}
                    lines={[restaurantLine(other, lang)]}
                    picture={picture}
                    poster={{ category: "matur-og-drykkur", line: placeName(other.city) }}
                    card="restaurant"
                    actions={
                      otherSlug && otherAction ? (
                        <BookingActionButton
                          action={otherAction}
                          lang={lang}
                          placeName={other.name}
                          provider={bookingProviderOf(other)}
                          locationChoices={separateBookingLocations(other)}
                          showProvider
                        />
                      ) : null
                    }
                  />
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <p className="mt-8 text-xs text-ink-2">
        {say(lang, "Staðreyndir um staðinn frá ", "Place facts from ")}
        <ExternalLink lang={lang} className="underline" href="https://www.openstreetmap.org/copyright">
          OpenStreetMap
        </ExternalLink>
        , ODbL.
      </p>

      {action ? (
        <>
          <div className="h-[calc(var(--book-bar-h)+3.5rem)] sm:hidden" aria-hidden />
          <RestaurantBookingBar name={place.name} action={action} lang={lang} provider={provider} locationChoices={locationChoices} phone={place.phone} />
        </>
      ) : null}
    </Container>
  );
}
