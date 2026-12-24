import { placedPhrase } from "@/lib/venue-case";
import { ExternalLink, MapPin } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventGrid } from "@/components/cards/event-card";
import { GeneratedPoster } from "@/components/cards/generated-poster";
import { ImageCredit } from "@/components/cards/image-credit";
import { StoredImage } from "@/components/cards/stored-image";
import { ExternalLink as OutLink } from "@/components/external-link";
import { MapBar } from "@/components/map-bar";
import { CalendarSubscribe } from "@/components/calendar-subscribe";
import { DayList } from "@/components/day-list";
import { FollowForm } from "@/components/digest-signup";
import { EventRail } from "@/components/event-rail";
import { JsonLd } from "@/components/json-ld";
import { ButtonLink, Container, EmptyState } from "@/components/ui";
import { categoryName, localize, t, toLang } from "@/lib/i18n";
import { largestUrl, pictureCredit } from "@/lib/images";
import { absoluteImage, alternates, buildDescription, fitTitle, openGraph } from "@/lib/seo";
import { venueDescription } from "@/lib/festival-copy";
import { venueFacts } from "@/server/data/seo-facts";
import { absoluteUrl } from "@/lib/site";
import { listByDay, listOngoing, searchEvents } from "@/server/data/events";
import { getVenueBySlug } from "@/server/data/places";
import { say } from "@/lib/say";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const v = await getVenueBySlug(slug);
  if (!v) return { title: say(lang, "Staður fannst ekki", "Venue not found") };
  const facts = await venueFacts(v.id);
  const locale = lang === "zh" ? "zh-Hans" : lang === "ja" ? "ja-JP" : lang === "en" ? "en-GB" : lang === "is" ? "is-IS" : lang;
  const cats = facts.categories.slice(0, 2).map((c) => categoryName(c, lang).toLocaleLowerCase(locale));
  const what = cats.length === 0 ? (say(lang, "dagskrá", "what’s on")) : facts.categories.length > 1 ? `${cats[0]} ${say(lang, "og fleira", "and more")}` : cats[0];
  const city = v.city && !v.name.includes(v.city) ? v.city : null;
  const title = fitTitle([v.name, cats[0] ? say(lang, city ? "{cat} og viðburðir í {city}" : "{cat} og viðburðir", city ? "{cat} and events in {city}" : "{cat} and events", { cat: cats[0], city: city ?? "" }) : what, city]);
  const address = [v.address, [v.postalCode, v.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const description = buildDescription([
    // Our own sentence; the venue description can come from a source and stays on the page.
    lang === "is"
      ? `${placedPhrase("Viðburðir", v.name, "is")}${v.city && !v.name.includes(v.city) ? `, ${v.city}` : ""}.`
      : `${say(lang, "Viðburðir á {name}", "Events at {name}", { name: v.name })}${v.city && !v.name.includes(v.city) ? `, ${v.city}` : ""}.`,
    facts.upcoming ? `${t(lang).vertical.count(facts.upcoming)}${cats.length ? ` ${say(lang, ", meðal annars {cats}", ", including {cats}", { cats: cats.join(say(lang, " og ", " and ")) })}` : ""}.` : null,
    address ? `${address}.` : null,
    say(lang, "Dagsetningar, tímar og hlekkir á miðasölu.", "Dates, times and links to tickets."),
  ]);
  const path = `/stadir/${slug}`;
  return { title, description, alternates: alternates(path, lang), openGraph: openGraph({ path, lang, title, description, image: largestUrl(v.picture) }) };
}

export default async function VenuePage({ params }: Props) {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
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
            "@type": "EventVenue",
            name: venue.name,
            url: absoluteUrl(localize(`/stadir/${venue.slug}`, lang)),
            image: absoluteImage(largestUrl(venue.picture)),
            address: { "@type": "PostalAddress", streetAddress: venue.address ?? undefined, postalCode: venue.postalCode ?? undefined, addressLocality: venue.city ?? undefined, addressCountry: "IS" },
            geo: hasGeo ? { "@type": "GeoCoordinates", latitude: venue.lat, longitude: venue.lng } : undefined,
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: say(lang, "Staðir", "Venues"), item: absoluteUrl(localize("/stadir", lang)) },
              { "@type": "ListItem", position: 2, name: venue.name, item: absoluteUrl(localize(`/stadir/${venue.slug}`, lang)) },
            ],
          },
        ]}
      />
      <header className="mt-4 grid gap-6 md:grid-cols-[minmax(0,380px)_1fr] md:gap-10">
        <figure className="m-0">
          <div className="poster relative aspect-[4/3] overflow-hidden rounded-sm border border-line bg-paper-2" style={{ background: venue.picture?.dominant ?? undefined }}>
            {venue.picture ? (
              <StoredImage picture={venue.picture} sizes="(min-width: 768px) 380px, 100vw" priority targetWidth={960} />
            ) : (
              <GeneratedPoster title={venue.name} line={venue.city} category="stadir" lang={lang} size="hero" />
            )}
          </div>
          {venue.picture ? (
            <figcaption>
              <ImageCredit text={venue.credit ?? pictureCredit(venue.picture)} href={venue.creditUrl} lang={lang} variant="caption" />
            </figcaption>
          ) : null}
        </figure>
        <div>
          <p className="eyebrow text-ink-2">{venue.city}</p>
          <h1 className="plakat mt-1 text-4xl sm:text-5xl" lang={lang}>{venue.name}</h1>
          {hasGeo ? (
            <MapBar lat={venue.lat!} lng={venue.lng!} address={address} lang={lang} className="mt-3" />
          ) : address ? (
            <p className="mt-3 flex items-center gap-1.5 text-ink-2">
              <MapPin aria-hidden className="size-4" /> {address}
            </p>
          ) : null}
          {venueDescription(venue, lang) ? (
            <p className="mt-4 max-w-prose text-lg leading-relaxed" lang={venueDescription(venue, lang)!.lang}>
              {venueDescription(venue, lang)!.text}
            </p>
          ) : null}
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm font-semibold">
            {venue.url ? (
              <OutLink href={venue.url} lang={lang} className="inline-flex min-h-12 items-center gap-1.5 underline underline-offset-4">
                {say(lang, "Vefsíða staðarins", "Venue website")} <ExternalLink aria-hidden className="size-3.5" />
              </OutLink>
            ) : null}
          </div>
          <div className="mt-6 flex flex-wrap items-start gap-4">
            <FollowForm kind="venue" targetId={venue.id} name={venue.name} />
            <CalendarSubscribe feed={`/dagatal/stadur/${venue.slug}.ics`} lang={lang} />
          </div>
        </div>
      </header>

      <section className="mt-12" aria-labelledby="a-dagskra">
        <h2 id="a-dagskra" className="sr-only">
          {say(lang, "Á dagskrá", "On the programme")}
        </h2>
        {days.groups.length === 0 && all.items.length === 0 ? (
          <EmptyState title={say(lang, "Ekkert á dagskrá í augnablikinu", "Nothing on at the moment")} />
        ) : days.groups.length ? (
          <DayList groups={days.groups} lang={lang} now={now} dayHref={(day) => `/vidburdir?stadur=${venue.slug}&dagur=${day}`} />
        ) : (
          <EventGrid events={all.items} lang={lang} now={now} />
        )}
        {all.hasMore || all.total > days.total ? (
          <div className="mt-10 flex justify-center">
            <ButtonLink variant="secondary" href={`/vidburdir?stadur=${venue.slug}&igangi=1`}>
              {lang === "is" ? placedPhrase("Sjá allt", venue.name, "is") : say(lang, "Sjá allt á {name}", "See everything at {name}", { name: venue.name })}
            </ButtonLink>
          </div>
        ) : null}
      </section>
      <EventRail title={s.rails.ongoing} events={ongoing} lang={lang} ink="var(--cat-syningar)" now={now} />
    </Container>
  );
}
