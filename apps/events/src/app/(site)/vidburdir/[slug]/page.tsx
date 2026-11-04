import { CalendarDays, ExternalLink, MapPin, Ticket, Users } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { EventArt } from "@/components/event-art";
import { EventRail } from "@/components/event-rail";
import { JsonLd } from "@/components/json-ld";
import { LazyMap } from "@/components/map";
import { SaveButton } from "@/components/saved";
import { ShareButton } from "@/components/share-button";
import { Badge, Chip, Container, EmptyState, buttonClass } from "@/components/ui";
import { formatPrice, plural } from "@/lib/format";
import { imageProps } from "@/lib/images";
import { absoluteUrl } from "@/lib/site";
import { factSummary, sourceInfo } from "@/lib/summary";
import { formatDate, formatLongDay, formatTime, formatWhen, isAllDay } from "@/lib/time";
import { getEventBySlug, getSimilarEvents, type EventDetail, type Occurrence } from "@/server/data/events";
import { resolveRedirect } from "@/server/redirects";

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

/** Deduplicates the metadata and page lookups within one request. */
const getEvent = cache(getEventBySlug);

/** The venue as shown: a placeholder ("Óþekktur staður") shows its address and has no page. */
function place(ev: EventDetail) {
  const v = ev.venue;
  if (!v) return null;
  return v.isPlaceholder ? { name: v.address ?? v.city ?? null, city: v.address ? v.city : null, slug: null } : { name: v.name, city: v.city, slug: v.slug };
}

/** Our own one-line summary from structured facts, for events without a description we may show. */
function summaryOf(ev: EventDetail) {
  const next = ev.occurrences[0];
  const p = place(ev);
  return factSummary({
    categoryName: ev.categories[0]?.name,
    startsAt: next?.startsAt,
    occurrenceCount: ev.occurrences.length,
    venueName: p?.name,
    city: p?.city,
    priceMin: next?.priceMin ?? ev.event.priceMin,
    priceMax: next?.priceMax ?? ev.event.priceMax,
    isFree: ev.event.isFree,
  });
}

function describe(ev: EventDetail) {
  return (ev.event.description ? `${summaryOf(ev)} ${ev.event.description}` : summaryOf(ev)).slice(0, 300);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const ev = await getEvent(slug);
  if (!ev) return { title: "Viðburður fannst ekki" };
  const description = describe(ev);
  return {
    title: ev.event.title,
    description,
    alternates: { canonical: `/vidburdir/${slug}` },
    openGraph: { title: ev.event.title, description, url: `/vidburdir/${slug}` },
  };
}

const saleOpensLater = (o: Occurrence, now: number) => o.onSaleAt != null && o.onSaleAt.getTime() > now;

function OccurrenceRow({ o, mainVenue, now }: { o: Occurrence; mainVenue: string | null; now: number }) {
  const price = formatPrice(o.priceMin, o.priceMax);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          <time dateTime={o.startsAt.toISOString()} className="capitalize">
            {formatLongDay(o.startsAt)}
          </time>
          {isAllDay(o.startsAt) ? null : <> kl. {formatTime(o.startsAt)}</>}
        </p>
        <p className="text-sm text-muted">
          {[o.venueName && o.venueName !== mainVenue ? o.venueName : null, price].filter(Boolean).join(" · ")}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {o.status === "postponed" ? <Badge>Frestað</Badge> : null}
        {o.soldOut ? (
          <Badge tone="solid">Uppselt</Badge>
        ) : saleOpensLater(o, now) ? (
          <Badge tone="accent">Í sölu {formatDate(o.onSaleAt!)}</Badge>
        ) : o.ticketUrl ? (
          <a href={o.ticketUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm")}>
            <Ticket aria-hidden className="size-4" /> Miðar
            <span className="sr-only">
              {" "}
              á {formatLongDay(o.startsAt)}, opnast í nýjum flipa
            </span>
          </a>
        ) : null}
      </div>
    </li>
  );
}

function jsonLdFor(ev: EventDetail, now: number) {
  const { event, venue, organizer } = ev;
  return ev.occurrences.slice(0, 10).map((o) => ({
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    description: event.description ?? summaryOf(ev),
    image: event.imageUrl ?? undefined,
    url: absoluteUrl(`/vidburdir/${event.slug}`),
    startDate: o.startsAt.toISOString(),
    endDate: o.endsAt?.toISOString(),
    eventStatus: `https://schema.org/${o.status === "postponed" ? "EventPostponed" : "EventScheduled"}`,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: venue
      ? {
          "@type": "Place",
          name: venue.isPlaceholder ? (venue.address ?? venue.city ?? "Óþekktur staður") : venue.name,
          address: {
            "@type": "PostalAddress",
            streetAddress: venue.address ?? undefined,
            postalCode: venue.postalCode ?? undefined,
            addressLocality: venue.city ?? undefined,
            addressCountry: "IS",
          },
          geo: venue.lat != null && venue.lng != null ? { "@type": "GeoCoordinates", latitude: venue.lat, longitude: venue.lng } : undefined,
        }
      : undefined,
    organizer: organizer ? { "@type": "Organization", name: organizer.name, url: organizer.url ?? undefined } : undefined,
    offers:
      o.priceMin != null
        ? {
            "@type": "Offer",
            price: o.priceMin,
            priceCurrency: "ISK",
            url: o.ticketUrl ?? event.url ?? undefined,
            availability: `https://schema.org/${o.soldOut ? "SoldOut" : saleOpensLater(o, now) ? "PreOrder" : "InStock"}`,
            validFrom: o.onSaleAt?.toISOString(),
          }
        : undefined,
  }));
}

export default async function EventPage({ params }: Props) {
  const { slug } = await params;
  const ev = await getEvent(slug);
  if (!ev) {
    // A merged duplicate: the proxy normally 301s these; this covers the minute before its cache refreshes.
    const to = await resolveRedirect(slug);
    if (to) permanentRedirect(`/vidburdir/${to}`);
    notFound();
  }
  const { event, venue, organizer, occurrences, categories } = ev;
  const similar = await getSimilarEvents(
    event.id,
    categories.map((c) => c.slug),
    8,
  );
  const now = ev.now.getTime();

  const next = occurrences[0];
  const allSoldOut = occurrences.length > 0 && occurrences.every((o) => o.soldOut);
  const buyable = occurrences.find((o) => !o.soldOut && o.ticketUrl && !saleOpensLater(o, now));
  const futureSale = buyable ? undefined : occurrences.find((o) => saleOpensLater(o, now));
  const prices = occurrences.map((o) => o.priceMin).filter((p): p is number => p != null);
  const price = formatPrice(
    prices.length ? Math.min(...prices) : event.priceMin,
    prices.length ? Math.max(...occurrences.map((o) => o.priceMax ?? 0)) : event.priceMax,
    event.isFree,
  );
  const address = venue
    ? [venue.address, [venue.postalCode, venue.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")
    : null;
  const shownPlace = place(ev);
  const realVenue = venue && !venue.isPlaceholder ? venue : null;
  const attribution = ev.sources.map((s) => ({ ...sourceInfo(s.name), url: s.url }));
  const jsonLd = jsonLdFor(ev, now);

  return (
    <Container className="pt-4 sm:pt-8">
      <JsonLd data={jsonLd.length === 1 ? jsonLd[0] : jsonLd} />
      <nav aria-label="Slóð" className="text-sm text-muted">
        <Link href="/vidburdir" className="hover:underline">
          Viðburðir
        </Link>
        {categories[0] ? (
          <>
            {" / "}
            <Link href={`/flokkar/${categories[0].slug}`} className="hover:underline">
              {categories[0].name}
            </Link>
          </>
        ) : null}
      </nav>

      <div className="relative mt-4 aspect-[16/10] overflow-hidden rounded-3xl bg-surface-2 sm:aspect-[21/9]">
        {event.imageUrl ? (
          <Image {...imageProps(event.imageUrl)} alt="" fill priority sizes="(min-width: 1152px) 1152px, 100vw" className="object-cover" />
        ) : (
          <EventArt category={categories[0]?.slug} size="hero" />
        )}
        <div className="absolute left-4 top-4 flex gap-2">
          {allSoldOut ? <Badge tone="solid">Uppselt</Badge> : null}
          {futureSale ? <Badge tone="solid">Í sölu {formatDate(futureSale.onSaleAt!)}</Badge> : null}
        </div>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_360px]">
        <div>
          {categories.length ? (
            <ul className="flex flex-wrap gap-2" aria-label="Flokkar">
              {categories.map((c) => (
                <li key={c.slug}>
                  <Chip href={`/flokkar/${c.slug}`}>{c.name}</Chip>
                </li>
              ))}
            </ul>
          ) : null}
          <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">{event.title}</h1>

          <dl className="mt-4 flex flex-col gap-2 text-base">
            {next ? (
              <div className="flex items-center gap-2">
                <CalendarDays aria-hidden className="size-5 shrink-0 text-accent" />
                <dt className="sr-only">Hvenær</dt>
                <dd className="font-semibold">
                  {formatWhen(next.startsAt)}
                  {occurrences.length > 1 ? (
                    <span className="font-normal text-muted">
                      {" "}
                      · {occurrences.length} {plural(occurrences.length, "dagsetning", "dagsetningar")}
                    </span>
                  ) : null}
                </dd>
              </div>
            ) : null}
            {shownPlace?.name ? (
              <div className="flex items-center gap-2">
                <MapPin aria-hidden className="size-5 shrink-0 text-accent" />
                <dt className="sr-only">Hvar</dt>
                <dd>
                  {shownPlace.slug ? (
                    <Link href={`/stadir/${shownPlace.slug}`} className="font-semibold hover:underline">
                      {shownPlace.name}
                    </Link>
                  ) : (
                    <span className="font-semibold">{shownPlace.name}</span>
                  )}
                  {shownPlace.city ? <span className="text-muted"> · {shownPlace.city}</span> : null}
                </dd>
              </div>
            ) : null}
            {organizer ? (
              <div className="flex items-center gap-2">
                <Users aria-hidden className="size-5 shrink-0 text-accent" />
                <dt className="sr-only">Skipuleggjandi</dt>
                <dd className="text-muted">
                  {organizer.url ? (
                    <a href={organizer.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      {organizer.name}
                    </a>
                  ) : (
                    organizer.name
                  )}
                </dd>
              </div>
            ) : null}
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {buyable ? (
              <a href={buyable.ticketUrl!} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "lg")}>
                <Ticket aria-hidden className="size-5" />
                {price && price !== "Ókeypis" ? `Miðar · ${price}` : "Miðar"}
                <ExternalLink aria-hidden className="size-4 opacity-70" />
                <span className="sr-only">, opnast í nýjum flipa</span>
              </a>
            ) : price ? (
              <span className="inline-flex h-12 items-center rounded-full bg-surface-2 px-6 text-base font-semibold">{price}</span>
            ) : null}
            <SaveButton eventId={event.id} title={event.title} />
            <ShareButton title={event.title} text={event.description ?? undefined} />
          </div>

          <section aria-labelledby="um" className="mt-10">
            <h2 id="um" className="font-display text-2xl font-bold tracking-tight">
              Um viðburðinn
            </h2>
            <p className="mt-3 max-w-prose whitespace-pre-line text-lg leading-relaxed">{event.description ?? summaryOf(ev)}</p>
            {attribution.length ? (
              <p className="mt-4 text-sm text-muted">
                {event.description ? "Heimild" : "Nánari upplýsingar"}:{" "}
                {attribution.map((a, i) => (
                  <span key={a.label + i}>
                    {i ? ", " : ""}
                    {a.url ? (
                      <a href={a.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-accent hover:underline">
                        {a.label} <ExternalLink aria-hidden className="size-3.5" />
                      </a>
                    ) : (
                      a.label
                    )}
                  </span>
                ))}
              </p>
            ) : event.url ? (
              <a href={event.url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline">
                Nánari upplýsingar <ExternalLink aria-hidden className="size-3.5" />
              </a>
            ) : null}
          </section>

          <section aria-labelledby="dagsetningar" className="mt-10">
            <h2 id="dagsetningar" className="font-display text-2xl font-bold tracking-tight">
              Dagsetningar
            </h2>
            {occurrences.length === 0 ? (
              <div className="mt-3">
                <EmptyState title="Engar dagsetningar á dagskrá">Viðburðurinn er liðinn eða nýjar dagsetningar ekki komnar.</EmptyState>
              </div>
            ) : (
              <ul className="mt-2 divide-y divide-border">
                {occurrences.map((o) => (
                  <OccurrenceRow key={o.id} o={o} mainVenue={venue?.name ?? null} now={now} />
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          {realVenue ? (
            <section aria-labelledby="stadur" className="overflow-hidden rounded-2xl border border-border bg-surface">
              {realVenue.lat != null && realVenue.lng != null ? (
                <div className="h-48">
                  <LazyMap
                    points={[{ id: realVenue.id, lat: realVenue.lat, lng: realVenue.lng, title: realVenue.name, lines: address ? [address] : [] }]}
                    zoom={14}
                    className="h-full w-full"
                  />
                </div>
              ) : null}
              <div className="p-5">
                <h2 id="stadur" className="font-display text-xl font-bold">
                  <Link href={`/stadir/${realVenue.slug}`} className="hover:underline">
                    {realVenue.name}
                  </Link>
                </h2>
                {address ? <p className="mt-1 text-sm text-muted">{address}</p> : null}
                {realVenue.description ? <p className="mt-3 text-sm">{realVenue.description}</p> : null}
                <div className="mt-4 flex flex-wrap gap-3 text-sm font-semibold">
                  <Link href={`/stadir/${realVenue.slug}`} className="text-accent hover:underline">
                    Fleira á þessum stað
                  </Link>
                  {realVenue.lat != null && realVenue.lng != null ? (
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${realVenue.lat}&mlon=${realVenue.lng}#map=16/${realVenue.lat}/${realVenue.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-accent hover:underline"
                    >
                      Opna kort
                    </a>
                  ) : null}
                </div>
              </div>
            </section>
          ) : null}
        </aside>
      </div>

      <EventRail title="Svipaðir viðburðir" events={similar.filter((s) => s.id !== event.id)} />
    </Container>
  );
}
