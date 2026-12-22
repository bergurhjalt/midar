import { placedPhrase } from "@/lib/venue-case";
import { ExternalLink, MapPin } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventGrid } from "@/components/cards/event-card";
import { StoredImage } from "@/components/cards/stored-image";
import { CalendarSubscribe } from "@/components/calendar-subscribe";
import { DayList } from "@/components/day-list";
import { FollowForm } from "@/components/digest-signup";
import { EventRail } from "@/components/event-rail";
import { JsonLd } from "@/components/json-ld";
import { LazyMap } from "@/components/map";
import { ButtonLink, Container, EmptyState } from "@/components/ui";
import { localize, t, toLang } from "@/lib/i18n";
import { largestUrl } from "@/lib/images";
import { alternates } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { listByDay, listOngoing, searchEvents } from "@/server/data/events";
import { getVenueBySlug } from "@/server/data/places";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const v = await getVenueBySlug(slug);
  if (!v) return { title: lang === "en" ? "Venue not found" : "Staður fannst ekki" };
  const img = largestUrl(v.picture);
  return {
    title: v.name,
    description: lang === "en" ? `Events at ${v.name}${v.city ? `, ${v.city}` : ""}.` : (v.description ?? `${placedPhrase("Viðburðir", v.name, "is")}${v.city && !v.name.includes(v.city) ? `, ${v.city}` : ""}.`),
    alternates: alternates(`/stadir/${slug}`, lang),
    openGraph: img ? { images: [img] } : undefined,
  };
}

export default async function VenuePage({ params }: Props) {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const en = lang === "en";
  const s = t(lang);
  const now = new Date();
  const venue = await getVenueBySlug(slug);
  if (!venue) notFound();
  const [days, ongoing, all] = await Promise.all([listByDay({ venue: slug }, { days: 14, perDay: 30, now }), listOngoing({ venue: slug }, 8, now), searchEvents({ venue: slug, sort: "dags", page: 1, limit: 24, kinds: ["event", "film", "match", "exhibition", "programme"] }, now)]);
  const address = [venue.address, [venue.postalCode, venue.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const hasGeo = venue.lat != null && venue.lng != null;

  return (
    <Container>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "LocalBusiness",
            name: venue.name,
            url: absoluteUrl(localize(`/stadir/${venue.slug}`, lang)),
            image: largestUrl(venue.picture),
            address: { "@type": "PostalAddress", streetAddress: venue.address ?? undefined, postalCode: venue.postalCode ?? undefined, addressLocality: venue.city ?? undefined, addressCountry: "IS" },
            geo: hasGeo ? { "@type": "GeoCoordinates", latitude: venue.lat, longitude: venue.lng } : undefined,
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: lang === "en" ? "Venues" : "Staðir", item: absoluteUrl(localize("/stadir", lang)) },
              { "@type": "ListItem", position: 2, name: venue.name, item: absoluteUrl(localize(`/stadir/${venue.slug}`, lang)) },
            ],
          },
        ]}
      />
      <header className="mt-4 grid gap-6 md:grid-cols-[minmax(0,380px)_1fr] md:gap-10">
        <div className="poster relative aspect-[4/3] overflow-hidden rounded-sm border border-line bg-paper-2" style={{ background: venue.picture?.dominant ?? undefined }}>
          {venue.picture ? (
            <StoredImage picture={venue.picture} sizes="(min-width: 768px) 380px, 100vw" priority targetWidth={960} />
          ) : hasGeo ? (
            <LazyMap points={[{ id: venue.id, lat: venue.lat!, lng: venue.lng!, title: venue.name }]} zoom={15} className="h-full w-full" />
          ) : (
            <div className="print absolute inset-0 flex items-end bg-ink p-5 text-paper">
              <p className="plakat text-4xl">{venue.name}</p>
            </div>
          )}
        </div>
        <div>
          <p className="eyebrow text-ink-2">{venue.city}</p>
          <h1 className="plakat mt-1 text-4xl sm:text-5xl">{venue.name}</h1>
          {address ? (
            <p className="mt-3 flex items-center gap-1.5 text-ink-2">
              <MapPin aria-hidden className="size-4" /> {address}
            </p>
          ) : null}
          {venue.description ? (
            <p className="mt-4 max-w-prose text-lg leading-relaxed" lang="is">
              {venue.description}
            </p>
          ) : null}
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm font-semibold">
            {venue.url ? (
              <a href={venue.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center gap-1.5 underline underline-offset-4">
                {en ? "Venue website" : "Vefsíða staðarins"} <ExternalLink aria-hidden className="size-3.5" />
              </a>
            ) : null}
            {hasGeo ? (
              <a href={`https://www.openstreetmap.org/?mlat=${venue.lat}&mlon=${venue.lng}#map=16/${venue.lat}/${venue.lng}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center underline underline-offset-4">
                {s.openMap}
              </a>
            ) : null}
          </div>
          <div className="mt-6 flex flex-wrap items-start gap-4">
            <FollowForm kind="venue" targetId={venue.id} name={venue.name} />
            <CalendarSubscribe feed={`/dagatal/stadur/${venue.slug}.ics`} lang={lang} />
          </div>
          {venue.credit ? (
            <p className="mt-4 text-xs text-ink-3">
              {en ? "Photo: " : "Mynd: "}
              {venue.creditUrl ? (
                <a href={venue.creditUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center underline">
                  {venue.credit}
                </a>
              ) : (
                venue.credit
              )}
            </p>
          ) : null}
        </div>
      </header>

      <section className="mt-12" aria-labelledby="a-dagskra">
        <h2 id="a-dagskra" className="sr-only">
          {en ? "On the programme" : "Á dagskrá"}
        </h2>
        {days.groups.length === 0 && all.items.length === 0 ? (
          <EmptyState title={en ? "Nothing on at the moment" : "Ekkert á dagskrá í augnablikinu"} />
        ) : days.groups.length ? (
          <DayList groups={days.groups} lang={lang} now={now} dayHref={(day) => `/vidburdir?stadur=${venue.slug}&dagur=${day}`} />
        ) : (
          <EventGrid events={all.items} lang={lang} now={now} />
        )}
        {all.hasMore || all.total > days.total ? (
          <div className="mt-10 flex justify-center">
            <ButtonLink variant="secondary" href={`/vidburdir?stadur=${venue.slug}&igangi=1`}>
              {en ? `See everything at ${venue.name}` : placedPhrase("Sjá allt", venue.name, "is")}
            </ButtonLink>
          </div>
        ) : null}
      </section>
      <EventRail title={s.rails.ongoing} events={ongoing} lang={lang} ink="var(--cat-syningar)" now={now} />
    </Container>
  );
}
