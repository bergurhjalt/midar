import { ExternalLink, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { EventGrid } from "@/components/event-card";
import { JsonLd } from "@/components/json-ld";
import { LazyMap } from "@/components/map";
import { ButtonLink, Container, EmptyState } from "@/components/ui";
import { imageProps } from "@/lib/images";
import { absoluteUrl } from "@/lib/site";
import { searchEvents } from "@/server/data/events";
import { getVenueBySlug } from "@/server/data/places";

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const v = await getVenueBySlug(slug);
  if (!v) return { title: "Staður fannst ekki" };
  return {
    title: v.name,
    description: v.description ?? `Viðburðir í ${v.name}${v.city ? `, ${v.city}` : ""}.`,
    alternates: { canonical: `/stadir/${slug}` },
  };
}

export default async function VenuePage({ params }: Props) {
  const { slug } = await params;
  const venue = await getVenueBySlug(slug);
  if (!venue) notFound();
  const result = await searchEvents({ venue: slug, sort: "dags", page: 1, limit: 24 });
  const address = [venue.address, [venue.postalCode, venue.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const hasGeo = venue.lat != null && venue.lng != null;

  return (
    <Container>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Place",
          name: venue.name,
          url: absoluteUrl(`/stadir/${venue.slug}`),
          image: venue.imageUrl ?? undefined,
          address: {
            "@type": "PostalAddress",
            streetAddress: venue.address ?? undefined,
            postalCode: venue.postalCode ?? undefined,
            addressLocality: venue.city ?? undefined,
            addressCountry: "IS",
          },
          geo: hasGeo ? { "@type": "GeoCoordinates", latitude: venue.lat, longitude: venue.lng } : undefined,
        }}
      />
      <header className="relative mt-4 overflow-hidden rounded-3xl bg-surface-2">
        {venue.imageUrl ? (
          <Image {...imageProps(venue.imageUrl)} alt="" fill priority sizes="(min-width: 1152px) 1152px, 100vw" className="object-cover" />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/10" />
        <div className="relative flex min-h-56 flex-col justify-end p-6 text-white sm:min-h-72 sm:p-10">
          <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-6xl">{venue.name}</h1>
          {address ? (
            <p className="mt-2 flex items-center gap-1.5 text-white/85 sm:text-lg">
              <MapPin aria-hidden className="size-4" /> {address}
            </p>
          ) : null}
        </div>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div>
          {venue.description ? <p className="max-w-prose text-lg leading-relaxed">{venue.description}</p> : null}
          {venue.url ? (
            <a
              href={venue.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
            >
              Vefsíða staðarins <ExternalLink aria-hidden className="size-3.5" />
            </a>
          ) : null}
        </div>
        {hasGeo ? (
          <div className="h-56 overflow-hidden rounded-2xl border border-border">
            <LazyMap
              points={[{ id: venue.id, lat: venue.lat!, lng: venue.lng!, title: venue.name, lines: address ? [address] : [] }]}
              zoom={14}
              className="h-full w-full"
            />
          </div>
        ) : null}
      </div>

      <section className="mt-12" aria-labelledby="a-dagskra">
        <h2 id="a-dagskra" className="mb-4 font-display text-2xl font-bold tracking-tight sm:text-3xl">
          Á dagskrá
        </h2>
        {result.items.length === 0 ? <EmptyState title="Ekkert á dagskrá í augnablikinu" /> : <EventGrid events={result.items} priorityCount={4} />}
        {result.hasMore ? (
          <div className="mt-10 flex justify-center">
            <ButtonLink variant="secondary" href={`/vidburdir?stadur=${venue.slug}`}>
              Sjá allt í {venue.name}
            </ButtonLink>
          </div>
        ) : null}
      </section>
    </Container>
  );
}
