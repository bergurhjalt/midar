import type { Metadata } from "next";
import { StoredImage } from "@/components/cards/stored-image";
import { GeneratedPoster } from "@/components/cards/generated-poster";
import { DateStrip } from "@/components/date-strip";
import { Link } from "@/components/lang";
import { Chip, Container, EmptyState, InkRule } from "@/components/ui";
import { categoryDef } from "@/lib/categories";
import { formatCount, t, toLang } from "@/lib/i18n";
import { alternates } from "@/lib/seo";
import { formatTime, isoDay, startOfDay } from "@/lib/time";
import { listCinemas, listFilms, type FilmCard } from "@/server/data/films";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const film = categoryDef("kvikmyndir")!;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { title: t(lang).film.title, description: t(lang).film.sub, alternates: alternates("/bio", lang) };
}

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

/** One film on the wall: 2:3 poster, rating, title, and the day's times per cinema. */
function FilmWallCard({ f, lang, day, priority }: { f: FilmCard; lang: "is" | "en"; day?: string; priority: boolean }) {
  const s = t(lang).film;
  return (
    <article className="lift group relative flex flex-col">
      <div className="poster relative aspect-[2/3] overflow-hidden rounded-sm border border-line bg-paper-2" style={{ background: f.poster?.dominant ?? undefined }}>
        {f.poster ? <StoredImage picture={f.poster} sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw" priority={priority} /> : <GeneratedPoster title={f.title} line={f.cinemas.map((c) => c.venueName).join(" · ")} category="kvikmyndir" lang={lang} />}
        {f.ageRating ? (
          <div className="absolute left-2 top-2 grid h-7 min-w-7 place-items-center rounded-xs bg-paper px-1.5 text-xs font-bold text-ink" title={s.ageRating}>
            {/^\D*(\d+)/.exec(f.ageRating)?.[1] ?? "L"}
          </div>
        ) : null}
        <div className="absolute bottom-2 left-2 flex gap-1">
          {f.dubbed ? <span className="rounded-xs bg-ink px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-paper">{s.dubbed}</span> : null}
          {f.subtitles ? <span className="rounded-xs bg-paper px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-ink">{f.subtitles.split(",")[0]}</span> : null}
        </div>
      </div>
      <div className="mt-2.5 flex flex-col gap-1 px-0.5">
        <h3 className="display line-clamp-2 text-base leading-tight sm:text-lg">
          <Link href={`/bio/${encodeURIComponent(f.key)}`} className="after:absolute after:inset-0 after:content-['']">
            {f.title}
          </Link>
        </h3>
        {f.genres.length || f.runtimeMinutes ? <p className="truncate text-xs text-ink-2">{[f.genres.slice(0, 2).join(", "), f.runtimeMinutes ? s.runtime(f.runtimeMinutes) : null].filter(Boolean).join(" · ")}</p> : null}
        <ul className="flex flex-col gap-1" aria-label={s.showtimes}>
          {f.cinemas.slice(0, 3).map((c) => {
            const times = day ? c.times : c.times.slice(0, 4);
            return (
              <li key={c.venueId} className="flex items-baseline gap-1.5 text-xs">
                <span className="w-16 shrink-0 truncate font-semibold text-ink-2">{c.venueName.replace(/^Sambíóin\s+/, "")}</span>
                <span className="flex flex-wrap gap-1">
                  {times.slice(0, 4).map((tm) => (
                    <span key={tm.startsAt.toISOString()} className="rounded-xs border border-line-strong px-1 py-0.5 font-semibold tabular-nums">
                      {formatTime(tm.startsAt, lang)}
                    </span>
                  ))}
                  {times.length > 4 ? <span className="rounded-xs bg-paper-3 px-1 py-0.5 font-semibold">{s.moreTimes(times.length - 4)}</span> : null}
                </span>
              </li>
            );
          })}
          {f.cinemas.length > 3 ? <li className="text-xs text-ink-2">{s.inCinemas(f.cinemas.length)}</li> : null}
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
  const day = dayRaw === "today" ? isoDay(startOfDay(now)) : dayRaw && /^\d{4}-\d{2}-\d{2}$/.test(dayRaw) ? dayRaw : undefined;
  const cinema = first(sp.bio);
  const dubbed = first(sp.tal) === "1";
  const ageMax = first(sp.aldur) === "born" ? 9 : undefined;
  const windowFilms = await listFilms({ day, cinema, dubbed, ageMax }, now);
  // Default cinema view looks 14 days ahead. If that is empty, show the next screenings.
  const later = !day && windowFilms.length === 0;
  const [films, cinemas] = await Promise.all([later ? listFilms({ cinema, dubbed, ageMax, days: 120 }, now) : Promise.resolve(windowFilms), listCinemas(now)]);
  const href = (patch: { dagur?: string; bio?: string; tal?: string; aldur?: string }) => {
    const q = new URLSearchParams();
    const merged = { dagur: day, bio: cinema, tal: dubbed ? "1" : undefined, aldur: ageMax ? "born" : undefined, ...patch };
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
            {formatCount(films.length, lang)} {lang === "en" ? "films" : "myndir"} · {formatCount(showings, lang)} {lang === "en" ? "showings" : "sýningar"}
          </p>
          <h1 id="bio-title" className="plakat mt-1 text-hero" style={{ color: film.ink }}>
            {s.title}
          </h1>
          <p className="mt-3 max-w-2xl text-ink-2">{s.sub}</p>
          <InkRule ink={film.ink} className="mt-5" />
          <DateStrip lang={lang} selectedDay={day} hrefFor={(sel) => href({ dagur: sel.day })} now={now} className="mt-6 pb-5" />
        </Container>
      </section>
      <Container>
        <nav aria-label={s.cinema} className="rail -mx-4 mt-5 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          <Chip href={href({ bio: undefined })} active={!cinema} ink={film.ink}>
            {s.allCinemas}
          </Chip>
          {cinemas.map((c) => (
            <Chip key={c.slug} href={href({ bio: c.slug })} active={cinema === c.slug} ink={film.ink}>
              {c.name}
            </Chip>
          ))}
          <span aria-hidden className="mx-1 w-px shrink-0 self-stretch bg-line" />
          <Chip href={href({ tal: dubbed ? undefined : "1" })} active={dubbed} ink="var(--cat-fjolskyldan)">
            {s.dubbed}
          </Chip>
          <Chip href={href({ aldur: ageMax ? undefined : "born" })} active={Boolean(ageMax)} ink="var(--cat-fjolskyldan)">
            {s.forKidsOnly}
          </Chip>
        </nav>
        <section className="mt-8" aria-label={s.title}>
          {later && films.length ? <p className="mb-6 text-ink-2">{lang === "en" ? "Nothing in the next 14 days. These are the next screenings." : "Ekkert á næstu 14 dögum. Hér eru næstu sýningar."}</p> : null}
          {films.length === 0 ? (
            <EmptyState title={day ? s.noFilms : lang === "en" ? "No screenings listed" : "Engar sýningar á skrá"} />
          ) : (
            <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {films.map((f, i) => (
                <li key={f.id}>
                  <FilmWallCard f={f} lang={lang} day={day} priority={i < 5} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </Container>
    </>
  );
}
