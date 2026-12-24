import { Ticket } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { StoredImage } from "@/components/cards/stored-image";
import { GeneratedPoster } from "@/components/cards/generated-poster";
import { ImageCredit } from "@/components/cards/image-credit";
import { StickyBookingBar } from "@/components/sticky-booking-bar";
import { JsonLd } from "@/components/json-ld";
import { Link } from "@/components/lang";
import { TicketLink } from "@/components/signals";
import { Badge, Container } from "@/components/ui";
import { categoryDef } from "@/lib/categories";
import { formatAgeRating, formatGenreList } from "@/lib/format";
import { plainDashes } from "@/lib/plain-dashes";
import { t, toLang } from "@/lib/i18n";
import { isLandscape, largestUrl, pictureCredit } from "@/lib/images";
import { townSuffix } from "@/lib/place-name";
import { absoluteImage, alternates, buildDescription, fitTitle, openGraph } from "@/lib/seo";
import { formatShowDay, formatTime, parseDay } from "@/lib/time";
import { filmSlug, getFilm } from "@/server/data/films";
import { say } from "@/lib/say";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string; key: string }> };
const load = cache((key: string) => getFilm(decodeURIComponent(key)));
const film = categoryDef("kvikmyndir")!;

/** Drop a trailing line that only repeats the genre and age tags. */
function filmDescription(description: string | null, facts: Array<string | null>): string | null {
  if (!description) return null;
  const lines = description.trim().split(/\n+/);
  const last = lines.at(-1)?.trim() ?? "";
  const repeats = facts.filter(Boolean).some((fact) => last.includes(String(fact)));
  if (lines.length > 1 && repeats && last.length < 80) lines.pop();
  return lines.join("\n\n").trim() || null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { key, lang: l } = await params;
  const lang = toLang(l);
  const f = await load(key);
  if (!f) return { title: say(lang, "Mynd fannst ekki", "Film not found") };
  const s = t(lang).film;
  const en = lang === "en";
  const path = `/bio/${filmSlug(f.key)}`;
  const title = fitTitle([f.title, say(lang, "sýningartímar í bíó", "showtimes in Icelandic cinemas")]);
  // Our own facts only; the synopsis is the distributor’s text and stays on the page.
  const facts = [formatGenreList(f.genres, lang), f.runtimeMinutes ? s.runtime(f.runtimeMinutes) : null, formatAgeRating(f.ageRating, lang)].filter(Boolean).join(" · ");
  const description = buildDescription([
    en ? `${f.title}: showtimes for the next 14 days in ${s.inCinemas(f.cinemas.length)}.` : `${f.title}: sýningartímar næstu 14 daga í ${s.inCinemas(f.cinemas.length)}.`,
    facts ? `${facts}.` : null,
    say(lang, "Veldu tíma og keyptu miða hjá bíóinu.", "Pick a time and buy tickets from the cinema."),
  ]);
  return { title, description, alternates: alternates(path, lang), openGraph: openGraph({ path, lang, title, description, image: largestUrl(f.poster) }) };
}

export default async function FilmPage({ params }: Props) {
  const { key, lang: l } = await params;
  const lang = toLang(l);
  const s = t(lang);
  const f = await load(key);
  if (!f) notFound();
  const facts = [formatGenreList(f.genres, lang), f.runtimeMinutes ? s.film.runtime(f.runtimeMinutes) : null, formatAgeRating(f.ageRating, lang), f.dubbed ? s.film.dubbed : null, f.subtitles ? `${s.film.subtitles}: ${f.subtitles}` : null].filter(Boolean);

  // A landscape still is not a poster: it gets a 16:10 frame instead of being cropped to 2:3.
  const wide = f.poster ? isLandscape(f.poster) : false;
  const firstTicket = f.days.flatMap((d) => d.cinemas.flatMap((c) => c.times)).find((tm) => tm.ticketUrl && !tm.soldOut);

  return (
    <Container className="pt-6 sm:pt-10">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Movie", name: f.title, alternateName: f.originalTitle ?? undefined, image: absoluteImage(largestUrl(f.poster)), description: lang === "is" && f.description ? plainDashes(f.description) : undefined, duration: f.runtimeMinutes ? `PT${f.runtimeMinutes}M` : undefined }} />
      <nav aria-label={say(lang, "Slóð", "Breadcrumb")} className="text-sm text-ink-2">
        <Link href="/bio" className="inline-flex min-h-12 min-w-12 items-center justify-center hover:underline">
          {s.film.title}
        </Link>
        {" / "}
        <span>{f.title}</span>
      </nav>
      <div className={wide ? "mt-4 grid gap-8 md:grid-cols-[minmax(0,420px)_1fr]" : "mt-4 grid gap-8 md:grid-cols-[minmax(0,300px)_1fr]"}>
        <figure className="m-0">
          <div className={wide ? "poster relative aspect-[16/10] w-full overflow-hidden rounded-sm border border-line bg-paper-2" : "poster relative mx-auto aspect-[2/3] w-full max-w-[220px] overflow-hidden rounded-sm border border-line bg-paper-2 sm:max-w-[300px]"} style={{ background: f.poster?.dominant ?? undefined }}>
            {f.poster ? <StoredImage picture={f.poster} sizes={wide ? "(min-width: 768px) 420px, 100vw" : "(min-width: 640px) 300px, 220px"} priority targetWidth={960} mark="film" /> : <GeneratedPoster title={f.title} line={f.runtimeMinutes ? s.film.runtime(f.runtimeMinutes) : null} category="kvikmyndir" lang={lang} size="hero" />}
            {f.format ? <span data-format className="absolute bottom-2 left-2 rounded-xs bg-ink px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-paper">{f.format}</span> : null}
          </div>
          {f.poster ? (
            <figcaption className={wide ? undefined : "mx-auto max-w-[220px] sm:max-w-[300px]"}>
              <ImageCredit text={pictureCredit(f.poster)} href={f.poster.creditUrl} lang={lang} variant="caption" />
            </figcaption>
          ) : null}
        </figure>
        <div>
          <h1 className="plakat text-4xl sm:text-5xl" lang={lang}>{plainDashes(f.title)}</h1>
          {f.originalTitle && f.originalTitle !== f.title ? <p className="mt-1 text-ink-2">{f.originalTitle}</p> : null}
          {facts.length ? (
            <ul className="mt-4 flex flex-wrap gap-1.5">
              {facts.map((x) => (
                <li key={x}>
                  <Badge>{x}</Badge>
                </li>
              ))}
            </ul>
          ) : null}
          {lang === "is" && filmDescription(f.description, facts) ? (
            <p className="mt-6 max-w-[65ch] text-lg leading-relaxed" lang="is">
              {filmDescription(f.description, facts)}
            </p>
          ) : null}
        </div>
      </div>

      <section aria-labelledby="synt" className="mt-12">
        <h2 id="synt" className="plakat border-b-2 pb-2 text-2xl sm:text-3xl" style={{ borderColor: film.ink }}>
          {s.film.showtimes}
        </h2>
        <div className="mt-4 flex flex-col">
          {f.days.map((d) => (
            <section key={d.day} aria-labelledby={`d-${d.day}`} className="border-b border-line py-4">
              <h3 id={`d-${d.day}`} className="text-sm font-semibold">
                {formatShowDay(parseDay(d.day), lang)}
              </h3>
              <ul className="mt-2 flex flex-col gap-3">
                {d.cinemas.map((c) => (
                  <li key={c.venueId} id={`d-${d.day}-${c.venueSlug ?? c.venueId}`}>
                    <p className="text-sm font-semibold text-ink-2">
                      {c.venueSlug ? (
                        <Link href={`/stadir/${c.venueSlug}`} className="inline-flex min-h-12 min-w-12 items-center justify-center hover:underline">
                          {c.venueName}
                        </Link>
                      ) : (
                        c.venueName
                      )}
                      {townSuffix(c.venueName, c.city) ? <span className="font-normal"> · {townSuffix(c.venueName, c.city)}</span> : null}
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {c.times.map((tm) =>
                        tm.ticketUrl && !tm.soldOut ? (
                          <li key={tm.startsAt.toISOString()}>
                            <TicketLink eventId={tm.eventId} href={tm.ticketUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center gap-1 rounded-xs border border-ink bg-paper px-3 text-sm font-semibold tabular-nums hover:bg-ink hover:text-paper">
                              <Ticket aria-hidden className="size-3.5" /> {formatTime(tm.startsAt, lang)}
                              <span className="sr-only">
                                , {s.tickets}, {s.opensNewTab}
                              </span>
                            </TicketLink>
                          </li>
                        ) : (
                          <li key={tm.startsAt.toISOString()} className="inline-flex min-h-12 items-center rounded-xs border border-line-strong px-3 text-sm font-semibold tabular-nums">
                            {formatTime(tm.startsAt, lang)}
                            {tm.soldOut ? <span className="ml-1 text-xs uppercase text-ink-2">{s.soldOut}</span> : null}
                          </li>
                        ),
                      )}
                    </ul>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
      {firstTicket?.ticketUrl ? <StickyBookingBar eventId={firstTicket.eventId} href={firstTicket.ticketUrl} label={s.tickets} price={`${formatShowDay(firstTicket.startsAt, lang)} ${formatTime(firstTicket.startsAt, lang)}`} lang={lang} /> : null}
    </Container>
  );
}
