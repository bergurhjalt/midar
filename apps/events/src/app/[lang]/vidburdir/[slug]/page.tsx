import { CalendarDays, CalendarPlus, ExternalLink, MapPin, PartyPopper, Ticket, Users } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { DigestSignup, FollowForm } from "@/components/digest-signup";
import { EventArt } from "@/components/event-art";
import { EventRail } from "@/components/event-rail";
import { JsonLd } from "@/components/json-ld";
import { Link } from "@/components/lang";
import { LazyMap } from "@/components/map";
import { SaveButton } from "@/components/saved";
import { ShareButton } from "@/components/share-button";
import { TicketLink, ViewBeacon } from "@/components/signals";
import { Badge, Chip, Container, EmptyState, buttonClass } from "@/components/ui";
import { formatPrice } from "@/lib/format";
import { categoryName, eventTitle, localize, t, toLang, type Lang } from "@/lib/i18n";
import { imageProps } from "@/lib/images";
import { alternates } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { factSummary, sourceInfo } from "@/lib/summary";
import { formatDate, formatLongDay, formatTime, formatWhen, isAllDay } from "@/lib/time";
import { getEventBySlug, getEventFestivals, getSimilarEvents, type EventDetail, type Occurrence } from "@/server/data/events";
import { resolveRedirect } from "@/server/redirects";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string; slug: string }> };

/** Deduplicates the metadata and page lookups within one request. */
const getEvent = cache(getEventBySlug);

/** The venue as shown: a placeholder ("Óþekktur staður") shows its address and has no page. */
function place(ev: EventDetail) {
  const v = ev.venue;
  if (!v) return null;
  return v.isPlaceholder ? { name: v.address ?? v.city ?? null, city: v.address ? v.city : null, slug: null } : { name: v.name, city: v.city, slug: v.slug };
}

/** Our own one-line summary from structured facts, for events without a description we may show. */
function summaryOf(ev: EventDetail, lang: Lang) {
  const next = ev.occurrences[0];
  const p = place(ev);
  return factSummary(
    {
      categoryName: ev.categories[0] ? categoryName(ev.categories[0], lang) : null,
      startsAt: next?.startsAt,
      occurrenceCount: ev.occurrences.length,
      venueName: p?.name,
      city: p?.city,
      priceMin: next?.priceMin ?? ev.event.priceMin,
      priceMax: next?.priceMax ?? ev.event.priceMax,
      isFree: ev.event.isFree,
    },
    lang,
  );
}

function describe(ev: EventDetail, lang: Lang) {
  return (ev.event.description ? `${summaryOf(ev, lang)} ${ev.event.description}` : summaryOf(ev, lang)).slice(0, 300);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const ev = await getEvent(slug);
  if (!ev) return { title: lang === "en" ? "Event not found" : "Viðburður fannst ekki" };
  const description = describe(ev, lang);
  const title = eventTitle(ev.event, lang);
  const path = `/vidburdir/${slug}`;
  return {
    title,
    description,
    alternates: alternates(path, lang),
    openGraph: { title, description, url: localize(path, lang), locale: t(lang).ogLocale },
  };
}

const saleOpensLater = (o: Occurrence, now: number) => o.onSaleAt != null && o.onSaleAt.getTime() > now;

function OccurrenceRow({ o, eventId, mainVenue, now, lang }: { o: Occurrence; eventId: string; mainVenue: string | null; now: number; lang: Lang }) {
  const s = t(lang);
  const price = formatPrice(o.priceMin, o.priceMax, false, lang);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          <time dateTime={o.startsAt.toISOString()} className="capitalize">
            {formatLongDay(o.startsAt, lang)}
          </time>
          {isAllDay(o.startsAt) ? null : (
            <>
              {" "}
              {s.at} {formatTime(o.startsAt, lang)}
            </>
          )}
        </p>
        <p className="text-sm text-muted">{[o.venueName && o.venueName !== mainVenue ? o.venueName : null, price].filter(Boolean).join(" · ")}</p>
      </div>
      <div className="flex items-center gap-2">
        {o.status === "postponed" ? <Badge>{s.postponed}</Badge> : null}
        {o.soldOut ? (
          <Badge tone="solid">{s.soldOut}</Badge>
        ) : saleOpensLater(o, now) ? (
          <Badge tone="accent">{s.onSaleFrom(formatDate(o.onSaleAt!, lang))}</Badge>
        ) : o.ticketUrl ? (
          <TicketLink eventId={eventId} href={o.ticketUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm")}>
            <Ticket aria-hidden className="size-4" /> {s.tickets}
            <span className="sr-only">
              {" "}
              {formatLongDay(o.startsAt, lang)}, {s.opensNewTab}
            </span>
          </TicketLink>
        ) : null}
      </div>
    </li>
  );
}

function jsonLdFor(ev: EventDetail, now: number, lang: Lang) {
  const { event, venue, organizer } = ev;
  return ev.occurrences.slice(0, 10).map((o) => ({
    "@context": "https://schema.org",
    "@type": "Event",
    name: eventTitle(event, lang),
    description: event.description ?? summaryOf(ev, lang),
    image: event.imageUrl ?? undefined,
    url: absoluteUrl(localize(`/vidburdir/${event.slug}`, lang)),
    inLanguage: lang,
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
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const s = t(lang);
  const ev = await getEvent(slug);
  if (!ev) {
    // A merged duplicate: the proxy normally 301s these; this covers the minute before its cache refreshes.
    const to = await resolveRedirect(slug);
    if (to) permanentRedirect(localize(`/vidburdir/${to}`, lang));
    notFound();
  }
  const { event, venue, organizer, occurrences, categories } = ev;
  const [similar, festivals] = await Promise.all([
    getSimilarEvents(
      event.id,
      categories.map((c) => c.slug),
      8,
    ),
    getEventFestivals(event.id),
  ]);
  const now = ev.now.getTime();
  const title = eventTitle(event, lang);

  const next = occurrences[0];
  const allSoldOut = occurrences.length > 0 && occurrences.every((o) => o.soldOut);
  const buyable = occurrences.find((o) => !o.soldOut && o.ticketUrl && !saleOpensLater(o, now));
  const futureSale = buyable ? undefined : occurrences.find((o) => saleOpensLater(o, now));
  const prices = occurrences.map((o) => o.priceMin).filter((p): p is number => p != null);
  const price = formatPrice(
    prices.length ? Math.min(...prices) : event.priceMin,
    prices.length ? Math.max(...occurrences.map((o) => o.priceMax ?? 0)) : event.priceMax,
    event.isFree,
    lang,
  );
  const address = venue ? [venue.address, [venue.postalCode, venue.city].filter(Boolean).join(" ")].filter(Boolean).join(", ") : null;
  const shownPlace = place(ev);
  const realVenue = venue && !venue.isPlaceholder ? venue : null;
  const attribution = ev.sources.map((src) => ({ ...sourceInfo(src.name), url: src.url }));
  const jsonLd = jsonLdFor(ev, now, lang);

  return (
    <Container className="pt-4 sm:pt-8">
      <JsonLd data={jsonLd.length === 1 ? jsonLd[0] : jsonLd} />
      <ViewBeacon eventId={event.id} />
      <nav aria-label={lang === "en" ? "Breadcrumb" : "Slóð"} className="text-sm text-muted">
        <Link href="/vidburdir" className="hover:underline">
          {s.nav.events}
        </Link>
        {categories[0] ? (
          <>
            {" / "}
            <Link href={`/flokkar/${categories[0].slug}`} className="hover:underline">
              {categoryName(categories[0], lang)}
            </Link>
          </>
        ) : null}
      </nav>

      <div className="relative mt-4 aspect-[16/10] overflow-hidden rounded-3xl bg-surface-2 sm:aspect-[21/9]">
        {event.imageUrl ? (
          <Image {...imageProps(event.imageUrl)} alt="" fill priority sizes="(min-width: 1152px) 1152px, 100vw" className="object-cover" />
        ) : (
          <EventArt category={categories[0]?.slug} size="hero" labelText={categories[0] && lang === "en" ? categoryName(categories[0], lang) : undefined} />
        )}
        <div className="absolute left-4 top-4 flex gap-2">
          {allSoldOut ? <Badge tone="solid">{s.soldOut}</Badge> : null}
          {futureSale ? <Badge tone="solid">{s.onSaleFrom(formatDate(futureSale.onSaleAt!, lang))}</Badge> : null}
        </div>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_360px]">
        <div>
          {categories.length || festivals.length ? (
            <ul className="flex flex-wrap gap-2" aria-label={s.nav.categories}>
              {festivals.map((f) => (
                <li key={f.slug}>
                  <Chip href={`/hatidir/${f.slug}`}>
                    <PartyPopper aria-hidden className="size-4" /> {f.name}
                  </Chip>
                </li>
              ))}
              {categories.map((c) => (
                <li key={c.slug}>
                  <Chip href={`/flokkar/${c.slug}`}>{categoryName(c, lang)}</Chip>
                </li>
              ))}
            </ul>
          ) : null}
          <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">{title}</h1>
          {lang === "en" && event.titleEn && event.titleEn !== event.title ? (
            <p lang="is" className="mt-1 text-muted">
              {event.title}
            </p>
          ) : null}

          <dl className="mt-4 flex flex-col gap-2 text-base">
            {next ? (
              <div className="flex items-center gap-2">
                <CalendarDays aria-hidden className="size-5 shrink-0 text-accent" />
                <dt className="sr-only">{s.when}</dt>
                <dd className="font-semibold">
                  {formatWhen(next.startsAt, ev.now, lang)}
                  {occurrences.length > 1 ? <span className="font-normal text-muted"> · {s.dates(occurrences.length)}</span> : null}
                </dd>
              </div>
            ) : null}
            {shownPlace?.name ? (
              <div className="flex items-center gap-2">
                <MapPin aria-hidden className="size-5 shrink-0 text-accent" />
                <dt className="sr-only">{s.where}</dt>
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
                <dt className="sr-only">{s.organizer}</dt>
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
              <TicketLink eventId={event.id} href={buyable.ticketUrl!} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "lg")}>
                <Ticket aria-hidden className="size-5" />
                {price && price !== s.free ? `${s.tickets} · ${price}` : s.tickets}
                <ExternalLink aria-hidden className="size-4 opacity-70" />
                <span className="sr-only">, {s.opensNewTab}</span>
              </TicketLink>
            ) : price ? (
              <span className="inline-flex h-12 items-center rounded-full bg-surface-2 px-6 text-base font-semibold">{price}</span>
            ) : null}
            <SaveButton eventId={event.id} title={title} />
            <ShareButton title={title} text={event.description ?? undefined} />
            {occurrences.length ? (
              <a href={`/dagatal/vidburdur/${event.slug}.ics`} className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-surface px-5 text-sm font-semibold hover:bg-surface-2">
                <CalendarPlus aria-hidden className="size-4" />
                {s.addToCalendar}
              </a>
            ) : null}
          </div>
          {organizer ? <FollowForm kind="organizer" targetId={organizer.id} name={organizer.name} className="mt-3" /> : null}

          <section aria-labelledby="um" className="mt-10">
            <h2 id="um" className="font-display text-2xl font-bold tracking-tight">
              {s.about}
            </h2>
            <p className="mt-3 max-w-prose whitespace-pre-line text-lg leading-relaxed" lang={event.description ? "is" : undefined}>
              {event.description ?? summaryOf(ev, lang)}
            </p>
            {attribution.length ? (
              <p className="mt-4 text-sm text-muted">
                {event.description ? s.source : s.moreInfo}:{" "}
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
                {s.moreInfo} <ExternalLink aria-hidden className="size-3.5" />
              </a>
            ) : null}
          </section>

          <section aria-labelledby="dagsetningar" className="mt-10">
            <h2 id="dagsetningar" className="font-display text-2xl font-bold tracking-tight">
              {s.datesTitle}
            </h2>
            {occurrences.length === 0 ? (
              <div className="mt-3">
                <EmptyState title={s.noDates}>{s.noDatesSub}</EmptyState>
              </div>
            ) : (
              <ul className="mt-2 divide-y divide-border">
                {occurrences.map((o) => (
                  <OccurrenceRow key={o.id} o={o} eventId={event.id} mainVenue={venue?.name ?? null} now={now} lang={lang} />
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
                {realVenue.description ? (
                  <p className="mt-3 text-sm" lang="is">
                    {realVenue.description}
                  </p>
                ) : null}
                <div className="mt-4 flex flex-wrap gap-3 text-sm font-semibold">
                  <Link href={`/stadir/${realVenue.slug}`} className="text-accent hover:underline">
                    {s.moreHere}
                  </Link>
                  {realVenue.lat != null && realVenue.lng != null ? (
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${realVenue.lat}&mlon=${realVenue.lng}#map=16/${realVenue.lat}/${realVenue.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-accent hover:underline"
                    >
                      {s.openMap}
                    </a>
                  ) : null}
                </div>
                <FollowForm kind="venue" targetId={realVenue.id} name={realVenue.name} className="mt-4" />
              </div>
            </section>
          ) : null}
        </aside>
      </div>

      <EventRail title={s.rails.similar} events={similar.filter((x) => x.id !== event.id)} lang={lang} />
      <DigestSignup className="mt-12" />
    </Container>
  );
}
