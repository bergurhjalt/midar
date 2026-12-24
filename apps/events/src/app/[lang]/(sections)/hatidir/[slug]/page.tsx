import { ExternalLink, Ticket } from "lucide-react";
import { ExternalLink as OutLink } from "@/components/external-link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { GeneratedPoster } from "@/components/cards/generated-poster";
import { ImageCredit } from "@/components/cards/image-credit";
import { pictureCredit } from "@/lib/images";
import { StoredImage } from "@/components/cards/stored-image";
import { CalendarSubscribe } from "@/components/calendar-subscribe";
import { JsonLd } from "@/components/json-ld";
import { Link } from "@/components/lang";
import { Badge, Chip, Container, EmptyState, buttonClass } from "@/components/ui";
import { categoryDef, textInk } from "@/lib/categories";
import { formatDateRange, formatPrice } from "@/lib/format";
import { plainDashes } from "@/lib/plain-dashes";
import { festivalDescription } from "@/lib/festival-copy";
import { eventTitle, localize, t, toLang, type Lang } from "@/lib/i18n";
import { largestUrl } from "@/lib/images";
import { absoluteImage, alternates, buildDescription, fitTitle, isoOffset, openGraph } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { formatTime, formatWeekdayDate } from "@/lib/time";
import { getFestival, scheduleByDay } from "@/server/data/festivals";
import { say } from "@/lib/say";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string; slug: string }> };
const load = cache(getFestival);
const ink = categoryDef("hatidir")!.ink;

/** "5. til 7. nóvember" / "5 to 7 November". */
const festivalDates = (f: { startsOn: string; endsOn: string }, lang: Lang) => formatDateRange(new Date(`${f.startsOn}T12:00:00Z`), new Date(`${f.endsOn}T12:00:00Z`), lang);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const data = await load(slug);
  if (!data) return { title: say(lang, "Hátíð fannst ekki", "Festival not found") };
  const f = data.festival;
  const when = festivalDates(f, lang);
  const img = largestUrl(f.picture) ?? f.heroImageUrl;
  const title = fitTitle([f.name, when]);
  const offVenue = data.slots.filter((x) => x.offVenue).length;
  const description = buildDescription([
    lang === "en" ? `${f.name}, ${when}: the full schedule by day and venue, including off-venue.` : `${f.name}, ${when}: öll dagskráin eftir dögum og stöðum, líka off-venue.`,
    data.slots.length ? (lang === "en" ? `${t(lang).eventsCount(data.slots.length)} on the schedule${offVenue ? `, ${offVenue} of them off-venue` : ""}.` : `${t(lang).eventsCount(data.slots.length)} á dagskrá${offVenue ? `, þar af ${offVenue} off-venue` : ""}.`) : null,
    festivalDescription(f, lang)?.lang === lang ? festivalDescription(f, lang)!.text : null,
  ]);
  const path = `/hatidir/${slug}`;
  return { title, description, alternates: alternates(path, lang), openGraph: openGraph({ path, lang, title, description, image: img }) };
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
  const dateLine = festivalDates(f, lang);
  const about = festivalDescription(f, lang);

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
          image: absoluteImage(largestUrl(f.picture)),
          description: about?.text,
          inLanguage: about?.lang,
          eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
          location: { "@type": "Place", name: "Reykjavík", address: { "@type": "PostalAddress", addressLocality: "Reykjavík", addressCountry: "IS" } },
          subEvent: slots.slice(0, 50).map((x) => ({ "@type": "Event", name: x.title, startDate: x.allDay ? x.startsAt.toISOString().slice(0, 10) : isoOffset(x.startsAt), url: absoluteUrl(localize(`/vidburdir/${x.slug}`, lang)), location: { "@type": "Place", name: x.venueName } })),
        }}
      />
      <header className="poster relative mt-4 overflow-hidden rounded-sm border border-line bg-paper-2" style={{ background: f.picture?.dominant ?? undefined }}>
        <div className="relative aspect-[16/9] sm:aspect-[21/9]">
          {f.picture ? <StoredImage picture={f.picture} sizes="(min-width: 1200px) 1200px, 100vw" priority targetWidth={1600} /> : <GeneratedPoster title={f.name} line={dateLine} category="hatidir" lang={lang} size="hero" />}
          {f.picture ? <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/5" /> : null}
          <div className={`absolute inset-x-0 bottom-0 p-6 sm:p-10 ${f.picture ? "text-white" : "sr-only"}`}>
            <p className="eyebrow text-white/85">{dateLine}</p>
            <h1 className="plakat mt-1 text-4xl sm:text-6xl" lang={lang}>{plainDashes(f.name)}</h1>
          </div>
        </div>
      </header>
      {f.picture ? <ImageCredit text={pictureCredit(f.picture)} lang={lang} variant="caption" /> : null}
      {!f.picture ? (
        <>
          <p className="eyebrow mt-6 text-ink-2">{dateLine}</p>
          <h1 className="plakat mt-1 text-4xl sm:text-6xl" lang={lang}>{plainDashes(f.name)}</h1>
        </>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {pass?.ticketUrl ? (
          <OutLink lang={lang} href={pass.ticketUrl} className={buttonClass("primary", "lg")}>
            <Ticket aria-hidden className="size-5" /> {say(lang, "Hátíðarpassar", "Festival passes")}
            {pass.priceMin ? ` · ${formatPrice(pass.priceMin, pass.priceMax, false, lang)}` : ""}
          </OutLink>
        ) : null}
        {f.url ? (
          <OutLink lang={lang} href={f.url} className="inline-flex min-h-12 items-center gap-1.5 text-sm font-semibold underline underline-offset-4">
            {say(lang, "Vefur hátíðarinnar", "Festival website")} <ExternalLink aria-hidden className="size-3.5" />
          </OutLink>
        ) : null}
      </div>
      {about ? (
        <p className="mt-6 max-w-prose text-lg leading-relaxed" lang={about.lang}>
          {about.text}
        </p>
      ) : null}
      <CalendarSubscribe feed={`/dagatal/hatid/${f.slug}.ics`} lang={lang} className="mt-6" />

      <nav aria-label={say(lang, "Dagar", "Days")} className="rail -mx-4 mt-8 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {days.map((d) => (
          <Chip key={d.day} href={`#dagur-${d.day}`} ink={ink}>
            <span>{formatWeekdayDate(new Date(`${d.day}T12:00:00Z`), lang)}</span>
          </Chip>
        ))}
      </nav>
      {offVenueCount ? <p className="mt-3 text-sm text-ink-2">{en ? `${offVenueCount} off-venue showings, usually with no ticket sale.` : `${offVenueCount} off-venue viðburðir, yfirleitt án miðasölu.`}</p> : null}

      {days.length === 0 ? (
        <div className="mt-8">
          <EmptyState title={say(lang, "Dagskráin er ekki komin", "The schedule isn't out yet")} />
        </div>
      ) : (
        days.map((d) => (
          <section key={d.day} id={`dagur-${d.day}`} aria-labelledby={`h-${d.day}`} className="mt-12 scroll-mt-32">
            <h2 id={`h-${d.day}`} className="plakat border-b-2 pb-2 text-2xl sm:text-3xl" style={{ borderColor: ink }}>
              {formatWeekdayDate(new Date(`${d.day}T12:00:00Z`), lang)}
            </h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {d.venues.map((v) => (
                <section key={v.name} aria-label={v.name} className="rounded-sm border border-line bg-paper-2 p-4">
                  <h3 className="display flex items-center justify-between gap-2 text-lg">
                    {v.slug ? (
                      <Link href={`/stadir/${v.slug}`} className="hover:underline">
                        {v.name}
                      </Link>
                    ) : (
                      <span>{v.name === "—" ? (say(lang, "Ýmsir staðir", "Various venues")) : v.name}</span>
                    )}
                    {v.offVenue ? <Badge>Off-venue</Badge> : null}
                  </h3>
                  <ul className="mt-2 divide-y divide-line">
                    {v.items.map((x) => (
                      <li key={x.occurrenceId} className="flex gap-3 py-2.5">
                        <span className="eyebrow w-16 shrink-0 tabular-nums" style={{ color: textInk(ink) }}>
                          {x.allDay ? (say(lang, "Tími ÓSTAÐFEST", "Time TBC")) : formatTime(x.startsAt, lang)}
                        </span>
                        <span className="min-w-0">
                          <Link href={`/vidburdir/${x.slug}`} className="font-semibold leading-snug hover:underline">
                            {eventTitle(x, lang)}
                          </Link>
                          <span className="block text-sm text-ink-2">{x.soldOut ? s.soldOut : formatPrice(x.priceMin, x.priceMax, x.isFree, lang)}</span>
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
