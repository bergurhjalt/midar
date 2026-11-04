import { ExternalLink, Ticket } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CalendarSubscribe } from "@/components/calendar-subscribe";
import { EventArt } from "@/components/event-art";
import { JsonLd } from "@/components/json-ld";
import { Link } from "@/components/lang";
import { Badge, Chip, Container, EmptyState, buttonClass } from "@/components/ui";
import { formatPrice } from "@/lib/format";
import { eventTitle, localize, t, toLang } from "@/lib/i18n";
import { imageProps } from "@/lib/images";
import { alternates } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { formatDate, formatLongDay, formatTime, isAllDay } from "@/lib/time";
import { getFestival, scheduleByDay } from "@/server/data/festivals";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string; slug: string }>; searchParams?: Promise<Record<string, string>> };

const load = cache(getFestival);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const data = await load(slug);
  if (!data) return { title: lang === "en" ? "Festival not found" : "Hátíð fannst ekki" };
  const f = data.festival;
  const when = `${formatDate(new Date(`${f.startsOn}T12:00:00Z`), lang)} – ${formatDate(new Date(`${f.endsOn}T12:00:00Z`), lang)}`;
  return {
    title: f.name,
    description: lang === "en" ? `${f.name}, ${when}: the full schedule by day and venue, including off-venue.` : `${f.name}, ${when}: öll dagskráin eftir dögum og stöðum, líka off-venue.`,
    alternates: alternates(`/hatidir/${slug}`, lang),
    openGraph: f.heroImageUrl ? { images: [f.heroImageUrl] } : undefined,
  };
}

export default async function FestivalPage({ params }: Props) {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const en = lang === "en";
  const s = t(lang);
  const data = await load(slug);
  if (!data) notFound();
  const { festival: f, slots, pass } = data;
  const days = scheduleByDay(slots);
  const offVenueCount = slots.filter((x) => x.offVenue).length;
  const dateLine = `${formatDate(new Date(`${f.startsOn}T12:00:00Z`), lang)} – ${formatDate(new Date(`${f.endsOn}T12:00:00Z`), lang)}`;

  return (
    <Container>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Festival",
          name: f.name,
          startDate: f.startsOn,
          endDate: f.endsOn,
          url: absoluteUrl(localize(`/hatidir/${f.slug}`, lang)),
          image: f.heroImageUrl ?? undefined,
          description: f.description ?? undefined,
          eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
          location: { "@type": "Place", name: "Reykjavík", address: { "@type": "PostalAddress", addressLocality: "Reykjavík", addressCountry: "IS" } },
          subEvent: slots.slice(0, 50).map((x) => ({ "@type": "Event", name: x.title, startDate: x.startsAt.toISOString(), url: absoluteUrl(`/vidburdir/${x.slug}`), location: { "@type": "Place", name: x.venueName } })),
        }}
      />
      <header className="relative mt-4 overflow-hidden rounded-3xl bg-surface-2">
        {f.heroImageUrl ? <Image {...imageProps(f.heroImageUrl)} alt="" fill priority sizes="(min-width: 1152px) 1152px, 100vw" className="object-cover" /> : <EventArt category="hatidir" size="hero" label={false} />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/10" />
        <div className="relative flex min-h-64 flex-col justify-end p-6 text-white sm:min-h-80 sm:p-10">
          <p className="font-semibold uppercase tracking-wider text-white/85">{dateLine}</p>
          <h1 className="mt-1 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">{f.name}</h1>
        </div>
      </header>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {pass?.ticketUrl ? (
          <a href={pass.ticketUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "lg")}>
            <Ticket aria-hidden className="size-5" /> {en ? "Festival passes" : "Hátíðarpassar"}
            {pass.priceMin ? ` · ${formatPrice(pass.priceMin, pass.priceMax, false, lang)}` : ""}
            <span className="sr-only">, {s.opensNewTab}</span>
          </a>
        ) : null}
        {f.url ? (
          <a href={f.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline">
            {en ? "Festival website" : "Vefur hátíðarinnar"} <ExternalLink aria-hidden className="size-3.5" />
          </a>
        ) : null}
      </div>
      {f.description ? (
        <p className="mt-6 max-w-prose text-lg leading-relaxed" lang="is">
          {f.description}
        </p>
      ) : null}
      <CalendarSubscribe feed={`/dagatal/hatid/${f.slug}.ics`} lang={lang} className="mt-6" />

      <nav aria-label={en ? "Days" : "Dagar"} className="rail -mx-4 mt-8 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {days.map((d) => (
          <Chip key={d.day} href={`#dagur-${d.day}`}>
            <span className="capitalize">{formatLongDay(new Date(`${d.day}T12:00:00Z`), lang)}</span>
          </Chip>
        ))}
      </nav>
      {offVenueCount ? (
        <p className="mt-3 text-sm text-muted">{en ? `${offVenueCount} off-venue showings, usually free.` : `${offVenueCount} off-venue viðburðir, yfirleitt ókeypis.`}</p>
      ) : null}

      {days.length === 0 ? (
        <div className="mt-8">
          <EmptyState title={en ? "The schedule isn't out yet" : "Dagskráin er ekki komin"} />
        </div>
      ) : (
        days.map((d) => (
          <section key={d.day} id={`dagur-${d.day}`} aria-labelledby={`h-${d.day}`} className="mt-10 scroll-mt-24">
            <h2 id={`h-${d.day}`} className="font-display text-2xl font-bold capitalize tracking-tight sm:text-3xl">
              {formatLongDay(new Date(`${d.day}T12:00:00Z`), lang)}
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {d.venues.map((v) => (
                <section key={v.name} aria-label={v.name} className="rounded-2xl border border-border bg-surface p-4">
                  <h3 className="flex items-center justify-between gap-2 font-display text-lg font-bold">
                    {v.slug ? (
                      <Link href={`/stadir/${v.slug}`} className="hover:underline">
                        {v.name}
                      </Link>
                    ) : (
                      <span>{v.name === "—" ? (en ? "Various venues" : "Ýmsir staðir") : v.name}</span>
                    )}
                    {v.offVenue ? <Badge>Off-venue</Badge> : null}
                  </h3>
                  <ul className="mt-2 divide-y divide-border">
                    {v.items.map((x) => (
                      <li key={x.occurrenceId} className="flex gap-3 py-2.5">
                        <span className="w-14 shrink-0 text-sm font-semibold tabular-nums text-accent">{isAllDay(x.startsAt) ? (en ? "All day" : "Allan d.") : formatTime(x.startsAt, lang)}</span>
                        <span className="min-w-0">
                          <Link href={`/vidburdir/${x.slug}`} className="font-semibold leading-snug hover:underline">
                            {eventTitle(x, lang)}
                          </Link>
                          <span className="block text-sm text-muted">
                            {x.soldOut ? s.soldOut : formatPrice(x.priceMin, x.priceMax, x.isFree, lang)}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </section>
        ))
      )}
    </Container>
  );
}
