import { filmSlug } from "@/lib/legacy-redirect";
import { CalendarDays, CalendarPlus, ExternalLink, MapPin, PartyPopper, Ticket, Users } from "lucide-react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { PatternFallback } from "@/components/cards/pattern-fallback";
import { StoredImage } from "@/components/cards/stored-image";
import { DigestSignup, FollowForm } from "@/components/digest-signup";
import { EventRail } from "@/components/event-rail";
import { JsonLd } from "@/components/json-ld";
import { Link } from "@/components/lang";
import { LazyMap } from "@/components/map";
import { SaveButton } from "@/components/saved";
import { ShareButton } from "@/components/share-button";
import { TicketLink, ViewBeacon } from "@/components/signals";
import { Badge, Chip, Container, EmptyState, buttonClass } from "@/components/ui";
import { categoryDef, inkFor, onInkFor } from "@/lib/categories";
import { formatAgeRating, formatGenreList, formatPrice } from "@/lib/format";
import { categoryName, eventTitle, localize, t, toLang, type Lang } from "@/lib/i18n";
import { largestUrl } from "@/lib/images";
import { absoluteImage, alternates, buildDescription, buildTitle, isoOffset, openGraph } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { factSummary, NO_ADMISSION, sourceInfo } from "@/lib/summary";
import { textLang } from "@/lib/text-lang";
import { formatDate, formatDateHeading, formatLongDay, formatRange, formatTime, formatWeekdayDate, formatWhen, isAllDay } from "@/lib/time";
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

/**
 * The meta description, from our own structured data only (type, date, venue, town, price as
 * published). Source text is never copied into it: it is theirs, and it can carry words we do
 * not use ("Ókeypis aðgangur").
 */
function describe(ev: EventDetail, lang: Lang) {
  const en = lang === "en";
  const tickets = ev.occurrences.some((o) => o.ticketUrl);
  const organizer = ev.organizer && ev.event.kind !== "match" && ev.organizer.name !== place(ev)?.name ? ev.organizer.name : null;
  return buildDescription([
    summaryOf(ev, lang),
    organizer ? `${t(lang).organizer}: ${organizer}.` : null,
    tickets ? (en ? "Dates, venue and a link to the ticket seller." : "Dagsetningar, staður og hlekkur á miðasölu.") : en ? "Dates and venue in one place." : "Dagsetningar og staður á einum stað.",
  ]);
}

/** "Jólatónleikar, Harpa, 21. des." for the title: the event, then where and when, as far as they fit. */
function titleOf(ev: EventDetail, lang: Lang) {
  const next = ev.occurrences[0];
  const ongoing = ev.event.kind === "exhibition" || ev.event.kind === "programme";
  return buildTitle([eventTitle(ev.event, lang), place(ev)?.name, next && !ongoing ? formatDateHeading(next.startsAt, lang) : null]);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const ev = await getEvent(slug);
  if (!ev) return { title: lang === "en" ? "Event not found" : "Viðburður fannst ekki" };
  const description = describe(ev, lang);
  const title = titleOf(ev, lang);
  const path = `/vidburdir/${slug}`;
  // The picture comes from opengraph-image.tsx next to this page.
  return { title, description, alternates: alternates(path, lang), openGraph: openGraph({ path, lang, title, description }) };
}

const saleOpensLater = (o: Occurrence, now: number) => o.onSaleAt != null && o.onSaleAt.getTime() > now;

function OccurrenceRow({ o, eventId, mainVenue, now, lang }: { o: Occurrence; eventId: string; mainVenue: string | null; now: number; lang: Lang }) {
  const s = t(lang);
  const price = formatPrice(o.priceMin, o.priceMax, false, lang);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          <time dateTime={o.startsAt.toISOString()}>
            {formatWeekdayDate(o.startsAt, lang)}
          </time>
          {isAllDay(o.startsAt) ? null : (
            <span className="eyebrow ml-2 text-ink-2">
              {s.at} {formatTime(o.startsAt, lang)}
            </span>
          )}
        </p>
        <p className="text-sm text-ink-2">{[o.venueName && o.venueName !== mainVenue ? o.venueName : null, price].filter(Boolean).join(" · ")}</p>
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
  const image = largestUrl(ev.picture);
  return ev.occurrences.slice(0, 10).map((o) => ({
    "@context": "https://schema.org",
    "@type": event.kind === "match" ? "SportsEvent" : event.kind === "film" ? "ScreeningEvent" : event.kind === "exhibition" ? "ExhibitionEvent" : "Event",
    name: eventTitle(event, lang),
    description: event.description ?? summaryOf(ev, lang),
    image: absoluteImage(image),
    url: absoluteUrl(localize(`/vidburdir/${event.slug}`, lang)),
    inLanguage: lang,
    startDate: isoOffset(o.startsAt),
    endDate: isoOffset(o.endsAt),
    eventStatus: `https://schema.org/${o.status === "postponed" ? "EventPostponed" : "EventScheduled"}`,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: venue
      ? {
          "@type": "Place",
          name: venue.isPlaceholder ? (venue.address ?? venue.city ?? "Óþekktur staður") : venue.name,
          address: { "@type": "PostalAddress", streetAddress: venue.address ?? undefined, postalCode: venue.postalCode ?? undefined, addressLocality: venue.city ?? undefined, addressCountry: "IS" },
          geo: venue.lat != null && venue.lng != null ? { "@type": "GeoCoordinates", latitude: venue.lat, longitude: venue.lng } : undefined,
        }
      : undefined,
    organizer: organizer ? { "@type": "Organization", name: organizer.name, url: organizer.url ?? undefined } : undefined,
    ...(ev.match ? { homeTeam: { "@type": "SportsTeam", name: ev.match.home.name }, awayTeam: { "@type": "SportsTeam", name: ev.match.away.name } } : {}),
    offers:
      o.priceMin != null && o.priceMin > 0
        ? {
            "@type": "Offer",
            price: o.priceMin,
            priceCurrency: "ISK",
            url: o.ticketUrl ?? event.url ?? undefined,
            availability: `https://schema.org/${o.soldOut ? "SoldOut" : saleOpensLater(o, now) ? "PreOrder" : "InStock"}`,
            validFrom: isoOffset(o.onSaleAt),
          }
        : undefined,
  }));
}

function HeroCrest({ side }: { side: NonNullable<EventDetail["match"]>["home"] }) {
  return side.crest ? (
    <span className="size-20 overflow-hidden rounded-full bg-white/90 p-2 @xl:size-28">
      <StoredImage picture={side.crest} sizes="112px" targetWidth={160} className="object-contain" style={{ background: "transparent" }} />
    </span>
  ) : (
    <span aria-hidden className="grid size-20 place-items-center rounded-full border border-white/30 bg-white/10 font-display text-2xl font-extrabold @xl:size-28">
      {side.name.replace(/[^A-ZÁÐÉÍÓÚÝÞÆÖ]/g, "").slice(0, 2) || side.name.slice(0, 2).toUpperCase()}
    </span>
  );
}

function MatchHero({ ev, lang }: { ev: EventDetail; lang: Lang }) {
  const m = ev.match!;
  const s = t(lang).sports;
  const played = m.result === "finished" && m.homeScore != null;
  const next = ev.occurrences[0];
  return (
    <div className="print @container relative overflow-hidden rounded-lg text-white" style={{ background: inkFor("ithrottir") }}>
      <p className="eyebrow px-6 pt-5 text-white/85">{[s.sports[m.sport] ?? m.sport, m.competition].filter(Boolean).join(" · ")}</p>
      {/* Sized by the hero's own width (it sits in a 420 px column on desktop), so both crests always fit. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-4 pb-8 pt-4 @xl:gap-8 @xl:px-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <HeroCrest side={m.home} />
          <span className="display text-lg leading-tight @xl:text-2xl">{m.home.name}</span>
        </div>
        <div className="flex flex-col items-center">
          {played ? (
            <span className="plakat text-5xl tabular-nums @xl:text-7xl">
              {m.homeScore}–{m.awayScore}
            </span>
          ) : next ? (
            <>
              <span className="eyebrow text-white/85">{formatLongDay(next.startsAt, lang)}</span>
              <span className="plakat text-5xl tabular-nums @xl:text-7xl">{isAllDay(next.startsAt) ? "–" : formatTime(next.startsAt, lang)}</span>
            </>
          ) : null}
        </div>
        <div className="flex flex-col items-center gap-3 text-center">
          <HeroCrest side={m.away} />
          <span className="display text-lg leading-tight @xl:text-2xl">{m.away.name}</span>
        </div>
      </div>
    </div>
  );
}

export default async function EventPage({ params }: Props) {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const s = t(lang);
  const ev = await getEvent(slug);
  if (!ev) {
    // A merged duplicate: the proxy normally 308s these; this covers the minute before its cache refreshes.
    const to = await resolveRedirect(slug);
    if (to) permanentRedirect(localize(`/vidburdir/${to}`, lang));
    notFound();
  }
  const { event, venue, organizer, occurrences, categories } = ev;
  const [similar, festivals] = await Promise.all([getSimilarEvents(event.id, categories.map((c) => c.slug), 8), getEventFestivals(event.id)]);
  const now = ev.now.getTime();
  const title = eventTitle(event, lang);
  const next = occurrences[0];
  const allSoldOut = occurrences.length > 0 && occurrences.every((o) => o.soldOut);
  const buyable = occurrences.find((o) => !o.soldOut && o.ticketUrl && !saleOpensLater(o, now));
  const futureSale = buyable ? undefined : occurrences.find((o) => saleOpensLater(o, now));
  const prices = occurrences.map((o) => o.priceMin).filter((p): p is number => p != null);
  const price = formatPrice(prices.length ? Math.min(...prices) : event.priceMin, prices.length ? Math.max(...occurrences.map((o) => o.priceMax ?? 0)) : event.priceMax, event.isFree, lang);
  const address = venue ? [venue.address, [venue.postalCode, venue.city].filter(Boolean).join(" ")].filter(Boolean).join(", ") : null;
  const shownPlace = place(ev);
  const realVenue = venue && !venue.isPlaceholder ? venue : null;
  const attribution = ev.sources.map((src) => ({ ...sourceInfo(src.name), url: src.url }));
  const jsonLd = jsonLdFor(ev, now, lang);
  const primary = categories[0]?.slug ?? null;
  const def = categoryDef(primary);
  const ink = inkFor(primary);
  const ongoing = event.kind === "exhibition" || event.kind === "programme";
  const shownDescription = lang === "en" && event.kind === "film" ? null : event.description;
  const whenLine = ongoing ? formatRange({ rangeStart: event.rangeStart, rangeEnd: event.rangeEnd, recurrence: event.recurrence, kind: event.kind }, ev.now, lang) : next ? formatWhen(next.startsAt, ev.now, lang) : null;
  const picture = ev.picture ?? (event.kind !== "match" ? ev.venuePicture : null);
  const usingVenuePhoto = !ev.picture && Boolean(ev.venuePicture);
  const credit = ev.picture ? null : ev.venuePicture?.credit ? { text: ev.venuePicture.license ?? ev.venuePicture.credit, url: ev.venuePicture.creditUrl } : await creditFor(ev);

  return (
    <Container className="pt-4 sm:pt-8">
      <JsonLd
        data={[
          ...(jsonLd.length ? jsonLd : []),
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: lang === "en" ? "What's on" : "Dagskrá", item: absoluteUrl(localize("/vidburdir", lang)) },
              { "@type": "ListItem", position: 2, name: title, item: absoluteUrl(localize(`/vidburdir/${event.slug}`, lang)) },
            ],
          },
        ]}
      />
      <ViewBeacon eventId={event.id} />
      <nav aria-label={lang === "en" ? "Breadcrumb" : "Slóð"} className="text-sm text-ink-2">
        <Link href="/vidburdir" className="inline-flex min-h-12 items-center hover:underline">
          {s.nav.events}
        </Link>
        {def ? (
          <>
            {" / "}
            <Link href={def.path} className="hover:underline">
              {lang === "en" ? def.nameEn : def.name}
            </Link>
          </>
        ) : null}
      </nav>

      <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-12">
        {/* Poster */}
        <div>
          {event.kind === "match" && ev.match ? (
            <MatchHero ev={ev} lang={lang} />
          ) : (
            <div className="poster relative mx-auto max-w-[420px] overflow-hidden rounded-sm border border-line bg-paper-2 lg:mx-0">
              <div className="flex h-7 items-center gap-1.5 px-3 text-xs font-semibold uppercase tracking-wider" style={{ background: ink, color: onInkFor(def?.slug) }}>
                {def ? <def.icon aria-hidden className="size-3.5" strokeWidth={2.25} /> : null}
                {def ? (lang === "en" ? def.nameEn : def.name) : s.kinds[event.kind]}
                {event.kind === "programme" ? ` · ${s.kinds.programme}` : ""}
              </div>
              {/* The picture keeps its own shape (between 2:3 and 16:9) so a landscape poster is never cropped to a portrait box. */}
              <div className="relative" style={{ background: picture?.dominant ?? undefined, aspectRatio: picture?.width && picture.height ? `${Math.min(16 / 9, Math.max(2 / 3, picture.width / picture.height))}` : event.kind === "film" ? "2 / 3" : ongoing ? "4 / 3" : "3 / 4" }}>
                {picture ? (
                  <StoredImage picture={picture} sizes="(min-width: 1024px) 420px, 100vw" priority targetWidth={960} />
                ) : (
                  <PatternFallback category={primary} />
                )}
                {allSoldOut ? <div className="ribbon">{s.soldOut}</div> : null}
                {futureSale ? (
                  <div className="absolute left-3 top-3">
                    <Badge tone="solid">{s.onSaleFrom(formatDate(futureSale.onSaleAt!, lang))}</Badge>
                  </div>
                ) : null}
              </div>
            </div>
          )}
          {credit ? (
            <p className="mt-2 text-xs text-ink-3">
              {usingVenuePhoto ? (lang === "en" ? "Venue photo: " : "Mynd af staðnum: ") : (lang === "en" ? "Photo: " : "Mynd: ")}
              {credit.url ? (
                <a href={credit.url} target="_blank" rel="noopener noreferrer" className="underline">
                  {credit.text}
                </a>
              ) : (
                credit.text
              )}
            </p>
          ) : usingVenuePhoto ? (
            <p className="mt-2 text-xs text-ink-3">{lang === "en" ? "Picture of the venue." : "Mynd af staðnum."}</p>
          ) : null}
        </div>

        {/* Facts */}
        <div className="min-w-0">
          {categories.length || festivals.length ? (
            <ul className="flex flex-wrap gap-1.5" aria-label={s.nav.categories}>
              {festivals.map((f) => (
                <li key={f.slug}>
                  <Chip href={`/hatidir/${f.slug}`}>
                    <PartyPopper aria-hidden className="size-4" /> {f.name}
                  </Chip>
                </li>
              ))}
              {categories.map((c) => {
                const d = categoryDef(c.slug);
                return (
                  <li key={c.slug}>
                    <Chip href={d?.path ?? `/flokkar/${c.slug}`}>{categoryName(c, lang)}</Chip>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {whenLine ? (
            <p className="eyebrow mt-4 text-xl" style={{ color: ongoing ? "var(--ok)" : ink }}>
              {whenLine}
            </p>
          ) : null}
          <h1 className="plakat mt-1 text-4xl sm:text-5xl lg:text-6xl">{title}</h1>
          {lang === "en" && event.titleEn && event.titleEn !== event.title ? (
            <p lang="is" className="mt-2 text-ink-2">
              {event.title}
            </p>
          ) : null}

          <dl className="mt-5 flex flex-col gap-2 text-base">
            {next && !ongoing ? (
              <div className="flex items-center gap-2">
                <CalendarDays aria-hidden className="size-5 shrink-0" style={{ color: ink }} />
                <dt className="sr-only">{s.when}</dt>
                <dd className="font-semibold">
                  {formatWhen(next.startsAt, ev.now, lang)}
                  {occurrences.length > 1 ? <span className="font-normal text-ink-2"> · {event.kind === "film" ? s.showings(occurrences.length) : s.dates(occurrences.length)}</span> : null}
                </dd>
              </div>
            ) : null}
            {shownPlace?.name ? (
              <div className="flex items-center gap-2">
                <MapPin aria-hidden className="size-5 shrink-0" style={{ color: ink }} />
                <dt className="sr-only">{s.where}</dt>
                <dd>
                  {shownPlace.slug ? (
                    <Link href={`/stadir/${shownPlace.slug}`} className="font-semibold hover:underline">
                      {shownPlace.name}
                    </Link>
                  ) : (
                    <span className="font-semibold">{shownPlace.name}</span>
                  )}
                  {shownPlace.city && shownPlace.city !== shownPlace.name ? <span className="text-ink-2"> · {shownPlace.city}</span> : null}
                </dd>
              </div>
            ) : null}
            {organizer && event.kind !== "match" ? (
              <div className="flex items-center gap-2">
                <Users aria-hidden className="size-5 shrink-0" style={{ color: ink }} />
                <dt className="sr-only">{s.organizer}</dt>
                <dd className="text-ink-2">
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
          {ev.film ? (
            <ul className="mt-4 flex flex-wrap gap-1.5">
              {[formatGenreList(ev.film.genres ?? [], lang), ev.film.runtime_minutes ? s.film.runtime(ev.film.runtime_minutes) : null, formatAgeRating(ev.film.age_rating, lang), ev.film.dubbed ? s.film.dubbed : null, ev.film.subtitles ? `${s.film.subtitles}: ${ev.film.subtitles}` : null].filter(Boolean).map((x) => (
                <li key={String(x)}>
                  <Badge>{x}</Badge>
                </li>
              ))}
            </ul>
          ) : event.ageMin && event.ageMin >= 18 ? (
            <p className="mt-3">
              <Badge tone="ink">{event.ageMin}+</Badge>
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {buyable ? (
              <TicketLink eventId={event.id} href={buyable.ticketUrl!} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "lg")}>
                <Ticket aria-hidden className="size-5" />
                {price && price !== s.free ? `${s.tickets} · ${price}` : s.tickets}
                <ExternalLink aria-hidden className="size-4 opacity-70" />
                <span className="sr-only">, {s.opensNewTab}</span>
              </TicketLink>
            ) : price || event.isFree ? (
              <span className="inline-flex h-12 items-center rounded-sm bg-paper-3 px-5 text-base font-semibold">{price ?? NO_ADMISSION[lang]}</span>
            ) : null}
            <SaveButton eventId={event.id} title={title} />
            <ShareButton title={title} text={event.description ?? undefined} />
            {occurrences.length ? (
              <a href={`/dagatal/vidburdur/${event.slug}.ics`} className={buttonClass("secondary", "md")}>
                <CalendarPlus aria-hidden className="size-4" />
                {s.addToCalendar}
              </a>
            ) : null}
          </div>
          {organizer && event.kind !== "match" ? <FollowForm kind="organizer" targetId={organizer.id} name={organizer.name} className="mt-3" /> : null}
          {ev.film ? (
            <p className="mt-4 text-sm">
              <Link href={`/bio/${filmSlug(ev.film.key)}`} className="font-semibold underline underline-offset-4">
                {s.film.allShowings}: {ev.film.title}
              </Link>
            </p>
          ) : null}

          {/* An English film page has no Icelandic synopsis; the English facts line stands in. */}
          <section aria-labelledby="um" className="mt-10">
            <h2 id="um" className="plakat border-b-2 pb-2 text-2xl" style={{ borderColor: ink }}>
              {s.about}
            </h2>
            <p className="mt-4 max-w-prose whitespace-pre-line break-words text-lg leading-relaxed" lang={shownDescription ? textLang(shownDescription) : undefined}>
              {shownDescription ?? summaryOf(ev, lang)}
            </p>
            {attribution.length ? (
              <p className="mt-4 text-sm text-ink-2">
                {shownDescription ? s.source : s.moreInfo}:{" "}
                {attribution.map((a, i) => (
                  <span key={a.label + i}>
                    {i ? ", " : ""}
                    {a.url ? (
                      <a href={a.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold underline underline-offset-4">
                        {a.label} <ExternalLink aria-hidden className="size-3.5" />
                      </a>
                    ) : (
                      a.label
                    )}
                  </span>
                ))}
              </p>
            ) : event.url ? (
              <a href={event.url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-4">
                {s.moreInfo} <ExternalLink aria-hidden className="size-3.5" />
              </a>
            ) : null}
          </section>

          <section aria-labelledby="dagsetningar" className="mt-10">
            <h2 id="dagsetningar" className="plakat border-b-2 pb-2 text-2xl" style={{ borderColor: ink }}>
              {event.kind === "film" ? s.showtimesTitle : s.datesTitle}
            </h2>
            {occurrences.length === 0 ? (
              <div className="mt-3">
                <EmptyState title={s.noDates}>{s.noDatesSub}</EmptyState>
              </div>
            ) : ongoing && occurrences.length > 14 ? (
              <p className="mt-4 text-ink-2">{whenLine}</p>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {occurrences.slice(0, 60).map((o) => (
                  <OccurrenceRow key={o.id} o={o} eventId={event.id} mainVenue={venue?.name ?? null} now={now} lang={lang} />
                ))}
              </ul>
            )}
          </section>

          {realVenue ? (
            <section aria-labelledby="stadur" className="mt-10 overflow-hidden rounded-md border border-line bg-paper-2">
              {realVenue.lat != null && realVenue.lng != null ? (
                <div className="h-48">
                  <LazyMap points={[{ id: realVenue.id, lat: realVenue.lat, lng: realVenue.lng, title: realVenue.name, lines: address ? [address] : [] }]} zoom={14} className="h-full w-full" />
                </div>
              ) : null}
              <div className="p-5">
                <h2 id="stadur" className="display text-xl">
                  <Link href={`/stadir/${realVenue.slug}`} className="hover:underline">
                    {realVenue.name}
                  </Link>
                </h2>
                {address ? <p className="mt-1 text-sm text-ink-2">{address}</p> : null}
                {realVenue.description ? (
                  <p className="mt-3 text-sm" lang={textLang(realVenue.description)}>
                    {realVenue.description}
                  </p>
                ) : null}
                <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold">
                  <Link href={`/stadir/${realVenue.slug}`} className="underline underline-offset-4">
                    {s.moreHere}
                  </Link>
                  {realVenue.lat != null && realVenue.lng != null ? (
                    <a href={`https://www.openstreetmap.org/?mlat=${realVenue.lat}&mlon=${realVenue.lng}#map=16/${realVenue.lat}/${realVenue.lng}`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                      {s.openMap}
                    </a>
                  ) : null}
                </div>
                <FollowForm kind="venue" targetId={realVenue.id} name={realVenue.name} className="mt-4" />
              </div>
            </section>
          ) : null}
        </div>
      </div>

      <EventRail title={s.rails.similar} events={similar.filter((x) => x.id !== event.id)} lang={lang} ink={ink} now={ev.now} />
      <DigestSignup className="mt-14" />
    </Container>
  );
}

/** Credit line for a venue photo that asks for one (Wikimedia Commons). */
async function creditFor(ev: EventDetail): Promise<{ text: string; url: string | null } | null> {
  if (!ev.venue?.imageId || ev.picture) return null;
  const { getDb, images } = await import("@midar/db");
  const { eq } = await import("drizzle-orm");
  const [row] = await getDb().select({ credit: images.credit, creditUrl: images.creditUrl }).from(images).where(eq(images.id, ev.venue.imageId)).limit(1);
  return row?.credit ? { text: row.credit, url: row.creditUrl } : null;
}
