import type { Lang } from "@/lib/locale";
import type { Metadata } from "next";
import { Ticket } from "lucide-react";
import { StoredImage } from "@/components/cards/stored-image";
import { CutBadges } from "@/components/cards/cut-badges";
import { ImageCredit } from "@/components/cards/image-credit";
import { isLandscape, pictureCredit } from "@/lib/images";
import { TicketLink } from "@/components/signals";
import { GeneratedPoster } from "@/components/cards/generated-poster";
import { DateStrip } from "@/components/date-strip";
import { Link } from "@/components/lang";
import { ChipRow } from "@/components/chip-row";
import { Chip, Container, EmptyState, InkRule } from "@/components/ui";
import { categoryDef } from "@/lib/categories";
import { formatGenreList } from "@/lib/format";
import { formatCount, t, toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { formatShowDay, formatTime, isoDay, parseDay, showingDay, startOfDay } from "@/lib/time";
import { filmSlug, listCinemas, listFilms, type CinemaTimes, type FilmCard, type Showtime } from "@/server/data/films";
import { say } from "@/lib/say";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const film = categoryDef("kvikmyndir")!;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: say(lang, "Bíó: kvikmyndir í sýningu og sýningartímar á Íslandi", "Film: movies showing and cinema showtimes in Iceland"),
    description: lang === "en"
      ? "Every film showing in Iceland, with showtimes for each cinema. Titles, ratings and times as the cinemas publish them. Pick a day to see what is on."
      : "Allar kvikmyndir í sýningu á Íslandi, með sýningartímum hvers bíós. Titlar og tímar eins og bíóin birta þá. Veldu dag til að sjá hvað er í sýningu.",
    alternates: alternates("/bio", lang),
    openGraph: openGraph({ path: "/bio", lang }),
  };
}

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

function timesByDay(times: Showtime[]): [string, Showtime[]][] {
  const groups = new Map<string, Showtime[]>();
  for (const time of [...times].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())) {
    const key = showingDay(time.startsAt);
    const list = groups.get(key) ?? [];
    list.push(time);
    groups.set(key, list);
  }
  return [...groups.entries()];
}

/** The first upcoming day at this cinema, or the selected day when the page is filtered to one. */
function cinemaDay(cinema: CinemaTimes, day: string | undefined, later: boolean): { day: string; times: Showtime[]; moreDays: boolean } | null {
  const groups = timesByDay(cinema.times);
  if (groups.length === 0) return null;
  if (!later && day) {
    const match = groups.find(([key]) => key === day);
    return match ? { day: match[0], times: match[1], moreDays: groups.length > 1 } : null;
  }
  const [first, ...rest] = groups;
  return first ? { day: first[0], times: first[1], moreDays: rest.length > 0 } : null;
}

/** One film on the wall: 2:3 poster, rating, title, and one day's times per cinema. */
function FilmWallCard({ f, lang, day, later, priority }: { f: FilmCard; lang: Lang; day?: string; later: boolean; priority: boolean }) {
  const s = t(lang).film;
  const rows = f.cinemas.map((cinema) => ({ cinema, slot: cinemaDay(cinema, day, later) })).filter((row) => row.slot);
  return (
    <article data-card="film" className="lift group relative flex gap-3 min-[820px]:flex-col">
      {/* self-start: the showtime column must never stretch the poster out of 2:3. */}
      <div className="poster relative aspect-[2/3] w-[104px] shrink-0 self-start overflow-hidden rounded-sm border border-line bg-paper-2 min-[820px]:w-full" style={{ background: f.poster?.dominant ?? undefined }}>
        {f.poster ? <StoredImage picture={f.poster} sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 820px) 33vw, 104px" priority={priority} mark="film" className={isLandscape(f.poster) ? "object-contain" : undefined} /> : <GeneratedPoster title={f.title} category="kvikmyndir" lang={lang} variant="stamp" />}
        {f.ageRating ? (
          <div className="absolute left-2 top-2 grid h-7 min-w-7 place-items-center rounded-xs bg-paper px-1.5 text-xs font-bold text-ink" title={s.ageRating}>
            {/^\D*(\d+)/.exec(f.ageRating)?.[1] ?? "L"}
          </div>
        ) : null}
        <div className="absolute inset-x-1.5 bottom-1.5 flex flex-col items-start gap-1">
          <div className="flex flex-wrap gap-1">
          {f.cuts.length ? <CutBadges cuts={f.cuts} lang={lang} /> : f.dubbed ? <span className="rounded-xs bg-ink px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-paper">{s.dubbed}</span> : null}
          {f.subtitles ? <span className="rounded-xs bg-paper px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-ink">{f.subtitles.split(",")[0]}</span> : null}
          {f.format ? <span data-format className="rounded-xs bg-ink px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-paper">{f.format}</span> : null}
          </div>
          {f.poster ? <ImageCredit text={pictureCredit(f.poster)} lang={lang} className="static max-w-full" /> : null}
        </div>
      </div>
      <div className="mt-0 flex min-w-0 flex-1 flex-col gap-1 min-[820px]:mt-2.5">
        <h2 className="display hyphens-auto break-words text-base leading-snug sm:text-lg">
          <Link href={`/bio/${filmSlug(f.key)}`} className="inline-flex min-h-12 items-center after:absolute after:inset-0 after:content-['']">
            {f.title}
          </Link>
        </h2>
        {f.genres.length || f.runtimeMinutes ? <p className="text-xs break-words text-ink-2">{[formatGenreList(f.genres.slice(0, 2), lang), f.runtimeMinutes ? s.runtime(f.runtimeMinutes) : null].filter(Boolean).join(" · ")}</p> : null}
        <ul className="flex flex-col gap-2" aria-label={s.showtimes}>
          {rows.slice(0, 3).map(({ cinema, slot }) => (
            <li key={cinema.venueId} className="text-xs">
              <span className="font-semibold text-ink-2">{cinema.venueName.replace(/^Sambíóin\s+/, "")}</span>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-ink-3">{formatShowDay(parseDay(slot!.day), lang)}</p>
              <span className="mt-1 flex flex-wrap gap-2">
                {slot!.times.slice(0, 4).map((tm) => {
                  const anchor = `#d-${slot!.day}-${cinema.venueSlug ?? cinema.venueId}`;
                  return tm.ticketUrl && !tm.soldOut ? (
                    <TicketLink key={tm.startsAt.toISOString()} eventId={tm.eventId} href={tm.ticketUrl} target="_blank" rel="noopener noreferrer" className="relative z-10 inline-flex min-h-12 items-center gap-1 rounded-xs border border-ink bg-paper px-3 font-semibold tabular-nums">
                      <Ticket aria-hidden className="size-3.5" />
                      {formatTime(tm.startsAt, lang)}
                      <span className="sr-only">, {t(lang).opensNewTab}</span>
                    </TicketLink>
                  ) : (
                    <Link key={tm.startsAt.toISOString()} href={`/bio/${filmSlug(f.key)}${anchor}`} className="relative z-10 inline-flex min-h-12 items-center rounded-xs border border-line-strong px-3 font-semibold tabular-nums">
                      {formatTime(tm.startsAt, lang)}
                    </Link>
                  );
                })}
                {slot!.times.length > 4 ? <span className="inline-flex min-h-12 items-center rounded-xs bg-paper-3 px-3 font-semibold">{s.moreTimes(slot!.times.length - 4)}</span> : null}
                {slot!.moreDays ? (
                  <Link href={`/bio/${filmSlug(f.key)}`} className="relative z-10 inline-flex min-h-12 items-center px-3 font-semibold text-ink-2">
                    {s.moreDays}
                  </Link>
                ) : null}
              </span>
            </li>
          ))}
          {rows.length > 3 ? <li className="text-xs text-ink-2">{s.inCinemas(rows.length)}</li> : null}
        </ul>
      </div>
    </article>
  );
}

export default async function CinemaPage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const s = t(lang).film;
  const now = new Date();
  const sp = await searchParams;
  const dayRaw = first(sp.dagur);
  const weekend = first(sp.helgi) === "1";
  const day = weekend ? undefined : dayRaw === "today" || !dayRaw ? isoDay(startOfDay(now)) : /^\d{4}-\d{2}-\d{2}$/.test(dayRaw) ? dayRaw : isoDay(startOfDay(now));
  const cinema = first(sp.bio);
  const dubbed = first(sp.tal) === "1";
  const ageMax = first(sp.aldur) === "born" ? 9 : undefined;
  const windowFilms = await listFilms({ day, cinema, dubbed, ageMax, days: weekend ? 4 : undefined }, now);
  // Default cinema view looks 14 days ahead. If that is empty, show the next screenings.
  const later = windowFilms.length === 0;
  const [films, cinemas] = await Promise.all([later ? listFilms({ cinema, dubbed, ageMax, days: 120 }, now) : Promise.resolve(windowFilms), listCinemas(now)]);
  const href = (patch: { dagur?: string; bio?: string; tal?: string; aldur?: string; helgi?: string }) => {
    const q = new URLSearchParams();
    const merged = { dagur: patch.helgi || patch.dagur === undefined && !("dagur" in patch) ? day : patch.dagur, helgi: "helgi" in patch ? patch.helgi : weekend ? "1" : undefined, bio: "bio" in patch ? patch.bio : cinema, tal: "tal" in patch ? patch.tal : dubbed ? "1" : undefined, aldur: "aldur" in patch ? patch.aldur : ageMax ? "born" : undefined };
    for (const [k, v] of Object.entries(merged)) if (v) q.set(k, v);
    const str = q.toString();
    return str ? `/bio?${str}` : "/bio";
  };
  const showings = films.reduce((n, f) => n + f.showings, 0);

  return (
    <>
      <section className="border-b border-line" aria-labelledby="bio-title">
        <Container className="pt-8 sm:pt-12">
          <p className="eyebrow text-ink-2">
            {formatCount(films.length, lang)} {say(lang, "myndir", "films")} · {formatCount(showings, lang)} {say(lang, "sýningar", "showings")}
          </p>
          <h1 id="bio-title" className="plakat mt-1 text-hero" style={{ color: film.ink }}>
            {s.title}
          </h1>
          <p className="mt-3 max-w-2xl text-ink-2">{s.sub}</p>
          <InkRule ink={film.ink} className="mt-5" />
          <DateStrip
            lang={lang}
            cinema
            selectedDay={weekend || day === isoDay(startOfDay(now)) ? undefined : day}
            emptyToday={later}
            selectedWhen={later ? undefined : weekend ? "helgin" : day === isoDay(startOfDay(now)) ? "idag" : undefined}
            hrefFor={(sel) => href({ dagur: sel.when === "idag" ? isoDay(startOfDay(now)) : sel.day, helgi: sel.when === "helgin" ? "1" : undefined })}
            now={now}
            className="mt-6 pb-5"
          />
        </Container>
      </section>
      <Container>
        <ChipRow label={s.cinema} className="mt-5 min-[820px]:hidden">
          <Chip href={href({ tal: dubbed ? undefined : "1" })} active={dubbed} ink="var(--cat-fjolskyldan)">
            {s.dubbed}
          </Chip>
          <Chip href={href({ aldur: ageMax ? undefined : "born" })} active={Boolean(ageMax)} ink="var(--cat-fjolskyldan)">
            {s.forKidsOnly}
          </Chip>
        </ChipRow>
        <ChipRow label={s.cinema} className="mt-2 min-[820px]:mt-5">
          <Chip href={href({ bio: undefined })} active={!cinema} ink={film.ink}>
            {s.allCinemas}
          </Chip>
          {cinemas.map((c) => (
            <Chip key={c.slug} href={href({ bio: c.slug })} active={cinema === c.slug} ink={film.ink}>
              {c.name}
            </Chip>
          ))}
          <span aria-hidden className="mx-1 hidden w-px shrink-0 self-stretch bg-line min-[820px]:block" />
          <Chip href={href({ tal: dubbed ? undefined : "1" })} active={dubbed} ink="var(--cat-fjolskyldan)" className="hidden min-[820px]:inline-flex">
            {s.dubbed}
          </Chip>
          <Chip href={href({ aldur: ageMax ? undefined : "born" })} active={Boolean(ageMax)} ink="var(--cat-fjolskyldan)" className="hidden min-[820px]:inline-flex">
            {s.forKidsOnly}
          </Chip>
        </ChipRow>
        <section className="mt-5" aria-label={s.title}>
          {later && films.length ? <p className="mb-6 text-ink-2">{say(lang, "Ekkert þennan dag. Hér eru næstu sýningar.", "Nothing on this day. These are the next screenings.")}</p> : null}
          {films.length === 0 ? (
            <EmptyState title={day ? s.noFilms : say(lang, "Engar sýningar á skrá", "No screenings listed")}>
              <Link href="/bio" className="font-semibold underline">{say(lang, "Sjá myndir dagsins", "See today's films")}</Link>
            </EmptyState>
          ) : (
            <ul className="flex flex-col gap-4 min-[820px]:grid min-[820px]:grid-cols-3 min-[820px]:gap-x-4 min-[820px]:gap-y-8 lg:grid-cols-4 xl:grid-cols-5">
              {films.map((f, i) => (
                <li key={f.id}>
                  <FilmWallCard f={f} lang={lang} day={day} later={later} priority={i < 5} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </Container>
    </>
  );
}
