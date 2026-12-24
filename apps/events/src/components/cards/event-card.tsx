import { Ticket } from "lucide-react";
import type { CSSProperties } from "react";
import { categoryDef, inkFor, onInkFor } from "@/lib/categories";
import { formatPrice, formatScore, scoreLabel } from "@/lib/format";
import { formatPlace } from "@/lib/place-name";
import { eventTitle, t, type Lang } from "@/lib/i18n";
import { isLandscape, pictureCredit, type Picture } from "@/lib/images";
import { groupListings } from "@/lib/group-listings";
import { markSharedPictures } from "@/lib/images";
import { isUntimed, showingsLabel, timesForDay } from "@/lib/showings";
import { formatDayLabel, formatRange, formatTime, formatWhen, timeTbc } from "@/lib/time";
import type { EventSummary } from "@/server/data/events";
import { Link } from "../lang";
import { SaveButton } from "../saved";
import { Badge, cn } from "../ui";
import { GeneratedPoster } from "./generated-poster";
import { StoredImage } from "./stored-image";
import { CutBadges } from "./cut-badges";
import { ImageCredit } from "./image-credit";
import { say } from "@/lib/say";

/**
 * The four card variants (DESIGN.md §6), chosen from events.kind. Every card is one stretched link
 * on the title; secondary links sit above it. `day` makes a film card show that day's times only.
 */
export type CardProps = {
  event: EventSummary;
  lang: Lang;
  priority?: boolean;
  sizes?: string;
  className?: string;
  /** ISO day the card is shown under (day-grouped lists); times shown are that day's. */
  day?: string;
  now?: Date;
  /** Film cards keep the 2:3 poster frame only on cinema pages; every other grid uses one 4:3 frame. */
  cinema?: boolean;
  /** A day with one or two events: first poster card lies horizontally from 820 px. */
  wide?: boolean;
};

/**
 * Card title type. A long single word ("Þorláksmessutónleikar") gets smaller type on a phone so it
 * fits a two-column card whole; hyphenation (lang="is") is the browser's next step, a mid-word break the last.
 */
export function cardTitleClass(title: string): string {
  const longest = Math.max(...title.split(/\s+/).map((word) => word.length), 1);
  return cn("display hyphens-auto break-words leading-snug", longest > 16 ? "text-sm sm:text-lg" : longest > 12 ? "text-[15px] sm:text-lg" : "text-lg sm:text-xl");
}

export function EventCard(props: CardProps) {
  switch (props.event.kind) {
    case "film":
      return <FilmCard {...props} />;
    case "match":
      return <MatchCard {...props} />;
    case "exhibition":
    case "programme":
      return <ExhibitionCard {...props} />;
    default:
      return <PosterCard {...props} />;
  }
}

function Band({ category, lang, label }: { category: string | null; lang: Lang; label?: string }) {
  const def = categoryDef(category);
  return (
    <div className="flex min-h-6 items-center gap-1.5 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider" style={{ background: inkFor(category), color: onInkFor(category) }}>
      {def ? <def.icon aria-hidden className="size-3.5 shrink-0" strokeWidth={2.25} /> : null}
      <span className="min-w-0 break-words">{label ?? (def ? (lang === "en" ? def.nameEn : def.name) : "")}</span>
    </div>
  );
}

function placeLine(event: Pick<EventSummary, "venueName" | "venueNames" | "venueCity">): string {
  return formatPlace(event.venueNames?.length ? event.venueNames : event.venueName, event.venueCity);
}

/** Poster card: 3:4 picture with a category band, then date, title, venue, price. */
export function PosterCard({ event, lang, priority = false, className, sizes = "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw", day, now, wide = false }: CardProps) {
  const s = t(lang);
  const title = eventTitle(event, lang);
  const price = formatPrice(event.priceMin, event.priceMax, event.isFree, lang);
  const times = timesForDay(event, day);
  const first = times[0] ?? event.nextStart;
  const untimed = times[0] ? isUntimed(event, first) : event.allDay;
  const clock = times.filter((d) => !isUntimed(event, d));
  const when = day
    ? clock.length === 0
      ? `${formatDayLabel(first, now, lang, untimed)} · ${timeTbc(lang)}`
      : `${formatDayLabel(first, now, lang, untimed)} ${s.at} ${clock.slice(0, 3).map((d) => formatTime(d, lang)).join(", ")}`
    : formatWhen(first, now, lang, untimed);
  const showingLine = showingsLabel(event, lang, day, now);
  const place = placeLine(event);
  return (
    <article data-card="event" className={cn("lift group relative flex flex-col", wide && "md:flex-row md:items-stretch md:gap-5", className)}>
      <div className={cn("poster relative overflow-hidden rounded-sm border border-line bg-paper-2", wide && "md:w-80 md:shrink-0")}>
        {event.picture && !event.picture.fromVenue ? <Band category={event.categorySlug} lang={lang} /> : null}
        <div className="relative aspect-[4/3]" style={{ background: event.picture?.dominant ?? undefined }}>
          {event.picture && !event.picture.fromVenue ? (
            <StoredImage picture={event.picture} sizes={sizes} priority={priority} targetWidth={480} mark="event" />
          ) : (
            <GeneratedPoster title={title} category={event.categorySlug} lang={lang} variant="stamp" date={first} />
          )}
          {event.picture && !event.picture.fromVenue ? <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/20" /> : null}
          {event.allSoldOut ? <div className="ribbon">{s.soldOut}</div> : null}
          {!event.allSoldOut && event.onSaleAt ? (
            <div className="absolute left-2 top-2">
              <Badge tone="solid">{s.onSaleFrom(formatDayLabel(event.onSaleAt, now, lang))}</Badge>
            </div>
          ) : !event.allSoldOut && event.isNew ? (
            <div className="absolute left-2 top-2">
              <Badge tone="accent">{s.newOnSale}</Badge>
            </div>
          ) : null}
          {/* The 18+ badge and the photo credit share one bottom column so they never overlap. */}
          {(event.ageMin && event.ageMin >= 18) || (event.picture && !event.picture.fromVenue && pictureCredit(event.picture)) ? (
            <div className="absolute inset-x-2 bottom-1.5 z-10 flex flex-col items-start gap-1">
              {event.ageMin && event.ageMin >= 18 ? <Badge tone="ink">{event.ageMin}+</Badge> : null}
              {event.picture && !event.picture.fromVenue ? <ImageCredit text={pictureCredit(event.picture)} lang={lang} className="static max-w-full" /> : null}
            </div>
          ) : null}
        </div>
        <div className="absolute right-2 top-8 z-10">
          <SaveButton eventId={event.id} title={title} variant="overlay" />
        </div>
      </div>
      <div className={cn("mt-2.5 flex flex-col gap-0.5 px-0.5", wide && "md:mt-0 md:justify-center")}>
        <p className={cn("eyebrow text-ink-2", wide && "md:text-[18px]")}>{when}</p>
        {showingLine ? <p className="text-xs text-ink-3">{showingLine}</p> : null}
        <h3 className={cn(cardTitleClass(title), wide && "md:text-[28px] md:leading-8")}>
          <Link href={`/vidburdir/${event.slug}`} className="inline-flex min-h-12 items-center after:absolute after:inset-0 after:content-['']">
            {title}
          </Link>
        </h3>
        {place ? <p className={cn("text-sm break-words text-ink-2", wide && "md:text-base md:leading-6")}>{place}</p> : null}
        {price ? <p className={cn("text-sm text-ink", wide && "md:text-base md:leading-6")}>{price}</p> : null}
      </div>
    </article>
  );
}

/** Film card: 2:3 poster, rating, title, showtime chips for the day. */
export function FilmCard({ event, lang, priority = false, className, sizes = "(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw", day, now, cinema = false }: CardProps) {
  const s = t(lang);
  const title = eventTitle(event, lang);
  const times = timesForDay(event, day);
  const shown = times.slice(0, 4);
  const rest = times.length - shown.length;
  const first = times[0] ?? event.nextStart;
  const showingLine = showingsLabel(event, lang, day, now);
  const photo = event.picture && !event.picture.fromVenue ? event.picture : null;
  // A poster fills a 2:3 frame; a 16:9 still, or a poster in the 4:3 grid frame, is shown whole on its own colour.
  const fit = photo && (cinema ? isLandscape(photo) : !isLandscape(photo)) ? "object-contain" : undefined;
  return (
    <article data-card="event" className={cn("lift group relative flex flex-col", className)}>
      <div className={cn("poster relative overflow-hidden rounded-sm border border-line bg-paper-2", cinema ? "aspect-[2/3]" : "aspect-[4/3]")} style={{ background: event.picture?.dominant ?? undefined }}>
        {photo ? (
          <StoredImage picture={photo} sizes={sizes} priority={priority} targetWidth={480} mark="event" className={fit} />
        ) : (
          <GeneratedPoster title={title} category="kvikmyndir" lang={lang} variant="stamp" date={first} />
        )}
        {event.picture && !event.picture.fromVenue ? <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/15" /> : null}
        {event.ageRating ? (
          <div className="absolute left-2 top-2 grid h-7 min-w-7 place-items-center rounded-xs bg-paper px-1.5 text-xs font-bold text-ink" title={s.film.ageRating}>
            {/^\d/.test(event.ageRating) ? event.ageRating.replace(/\D.*$/, "") : "L"}
          </div>
        ) : null}
        {/* Badges and the photo credit share one bottom column, credit last, so they stack and never overlap. */}
        {event.cuts?.length || event.dubbed || pictureCredit(photo) ? (
          <div data-film-foot className="absolute inset-x-2 bottom-1.5 z-10 flex flex-col items-start gap-1">
            {event.cuts?.length ? <CutBadges cuts={event.cuts} lang={lang} /> : event.dubbed ? <Badge tone="solid">{s.film.dubbed}</Badge> : null}
            {photo ? <ImageCredit text={pictureCredit(photo)} lang={lang} className="static max-w-full" /> : null}
          </div>
        ) : null}
        <div className="absolute right-2 top-2 z-10">
          <SaveButton eventId={event.id} title={title} variant="overlay" />
        </div>
      </div>
      <div className="mt-2.5 flex flex-col gap-1 px-0.5">
        <h3 className="display hyphens-auto break-words text-base leading-snug sm:text-lg">
          <Link href={`/vidburdir/${event.slug}`} className="inline-flex min-h-12 items-center after:absolute after:inset-0 after:content-['']">
            {title}
          </Link>
        </h3>
        {!day ? <p className="text-xs font-semibold tabular-nums text-ink">{times[0] && isUntimed(event, first) ? timeTbc(lang) : formatDayLabel(first, now, lang, times[0] ? isUntimed(event, first) : event.allDay)}</p> : null}
        {placeLine(event) ? <p className="text-xs break-words text-ink-2">{placeLine(event)}</p> : null}
        {showingLine ? <p className="text-xs text-ink-2">{showingLine}</p> : null}
        {shown.length ? (
          <ul className="flex flex-wrap gap-1" aria-label={s.film.showtimes}>
            {shown.map((d) => (
              <li key={d.toISOString()} className="rounded-xs border border-line-strong px-1.5 py-0.5 text-xs font-semibold tabular-nums">
                {formatTime(d, lang)}
              </li>
            ))}
            {rest > 0 ? <li className="rounded-xs bg-paper-3 px-1.5 py-0.5 text-xs font-semibold">{s.film.moreTimes(rest)}</li> : null}
          </ul>
        ) : null}
      </div>
    </article>
  );
}

function Crest({ picture, name, size = 56 }: { picture: Picture | null; name: string; size?: number }) {
  const style: CSSProperties = { width: size, height: size };
  if (!picture) {
    return (
      <div className="grid shrink-0 place-items-center rounded-full border border-line-strong bg-paper-3 font-display text-base font-extrabold text-ink-2" style={style} aria-hidden>
        {name.replace(/[^A-ZÁÐÉÍÓÚÝÞÆÖ]/g, "").slice(0, 2) || name.slice(0, 2).toUpperCase()}
      </div>
    );
  }
  return (
    <div className="shrink-0 overflow-hidden rounded-full bg-white/90 p-1" style={style}>
      <StoredImage picture={picture} sizes={`${size}px`} targetWidth={160} className="object-contain" style={{ background: "transparent" }} />
    </div>
  );
}

/** Match card: competition eyebrow, two crests, kick-off or score large in the middle, venue, ticket link. */
export function MatchCard({ event, lang, className, day, now }: CardProps) {
  const s = t(lang);
  const m = event.match;
  const title = eventTitle(event, lang);
  const firstOfDay = timesForDay(event, day)[0];
  const first = firstOfDay ?? event.nextStart;
  const untimed = firstOfDay ? isUntimed(event, first) : event.allDay;
  const played = m?.result === "finished" && m.homeScore != null && m.awayScore != null;
  const sportLabel = m ? s.sports.sports[m.sport] ?? m.sport : "";
  const ticket = event.priceMin != null || !event.isFree;
  return (
    <article data-card="event" className={cn("lift group relative flex flex-col", className)}>
      <div className="poster relative overflow-hidden rounded-sm border border-line bg-paper-2">
        <Band category="ithrottir" lang={lang} label={[sportLabel, m?.competition].filter(Boolean).join(" · ")} />
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-4">
          <div className="flex min-w-0 flex-col items-center gap-2 text-center">
            <Crest picture={m?.home.crest ?? null} name={m?.home.name ?? ""} />
            <span className="text-sm font-semibold leading-tight break-words">{m?.home.name}</span>
          </div>
          <div className="flex flex-col items-center px-1">
            {played ? (
              <span className="plakat text-3xl tabular-nums sm:text-4xl">
                <span aria-hidden>{formatScore(m!.homeScore!, m!.awayScore!)}</span>
                <span className="sr-only">{scoreLabel(m!.home.name, m!.homeScore!, m!.away.name, m!.awayScore!)}</span>
              </span>
            ) : (
              <>
                <span className="eyebrow text-ink-2">{formatDayLabel(first, now, lang, untimed)}</span>
                <span className="plakat text-3xl tabular-nums sm:text-4xl">{untimed ? (say(lang, "Tími ÓSTAÐFEST", "Time TBC")) : formatTime(first, lang)}</span>
              </>
            )}
            {played ? <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">{s.sports.finished}</span> : null}
          </div>
          <div className="flex min-w-0 flex-col items-center gap-2 text-center">
            <Crest picture={m?.away.crest ?? null} name={m?.away.name ?? ""} />
            <span className="text-sm font-semibold leading-tight break-words">{m?.away.name}</span>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line px-3 py-2 text-xs text-ink-2">
          <span className="min-w-0 break-words">{placeLine(event)}</span>
          {!played && ticket ? (
            <span className="inline-flex items-center gap-1 font-semibold text-ink">
              <Ticket aria-hidden className="size-3.5" /> {s.tickets}
            </span>
          ) : null}
        </div>
        <div className="absolute right-2 top-8 z-10">
          <SaveButton eventId={event.id} title={title} variant="overlay" />
        </div>
      </div>
      <h3 className="sr-only">
        <Link href={`/vidburdir/${event.slug}`} className="after:absolute after:inset-0 after:content-['']">
          {title}
        </Link>
      </h3>
    </article>
  );
}

/** Exhibition / programme card: 4:3 picture, title, venue, the range line instead of a clock time. */
export function ExhibitionCard({ event, lang, priority = false, className, sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw", now }: CardProps) {
  const title = eventTitle(event, lang);
  const range = formatRange({ rangeStart: event.rangeStart, rangeEnd: event.rangeEnd, recurrence: event.recurrence, kind: event.kind }, now, lang);
  const place = placeLine(event);
  const price = formatPrice(event.priceMin, event.priceMax, event.isFree, lang);
  return (
    <article data-card="event" className={cn("lift group relative flex flex-col", className)}>
      <div className="poster relative overflow-hidden rounded-sm border border-line bg-paper-2">
        {event.picture && !event.picture.fromVenue ? <Band category={event.categorySlug} lang={lang} label={event.kind === "programme" ? t(lang).kinds.programme : undefined} /> : null}
        <div className="relative aspect-[4/3]" style={{ background: event.picture?.dominant ?? undefined }}>
          {event.picture && !event.picture.fromVenue ? (
            <StoredImage picture={event.picture} sizes={sizes} priority={priority} targetWidth={640} mark="event" />
          ) : (
            <GeneratedPoster title={title} category={event.categorySlug} lang={lang} variant="stamp" />
          )}
          {event.picture && !event.picture.fromVenue ? <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/15" /> : null}
          {event.picture && !event.picture.fromVenue ? <ImageCredit text={pictureCredit(event.picture)} lang={lang} /> : null}
        </div>
        <div className="absolute right-2 top-8 z-10">
          <SaveButton eventId={event.id} title={title} variant="overlay" />
        </div>
      </div>
      <div className="mt-2.5 flex flex-col gap-0.5 px-0.5">
        <p className="eyebrow text-ok">{range}</p>
        <h3 className={cardTitleClass(title)}>
          <Link href={`/vidburdir/${event.slug}`} className="inline-flex min-h-12 items-center after:absolute after:inset-0 after:content-['']">
            {title}
          </Link>
        </h3>
        {place ? <p className="text-sm break-words text-ink-2">{place}</p> : null}
        {price ? <p className="text-sm text-ink">{price}</p> : null}
      </div>
    </article>
  );
}

/** Grid of cards: 2 columns on mobile for posters and films, 1 for match and exhibition cards. */
export function EventGrid({ events, lang, priorityCount = 0, day, now, cinema = false, sparse = false }: { events: EventSummary[]; lang: Lang; priorityCount?: number; day?: string; now?: Date; cinema?: boolean; sparse?: boolean }) {
  const grouped = markSharedPictures(groupListings(events, day));
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-3 lg:grid-cols-4">
      {grouped.map((e, i) => {
        const wide = sparse && i === 0 && e.kind !== "film" && e.kind !== "match";
        return (
          <li key={`${e.id}-${day ?? ""}`} className={cn((e.kind === "match" || e.kind === "exhibition" || e.kind === "programme") && "col-span-2 md:col-span-1 lg:col-span-2", wide && "col-span-2")}>
            <EventCard event={e} lang={lang} priority={i < priorityCount} day={day} now={now} cinema={cinema} wide={wide} />
          </li>
        );
      })}
    </ul>
  );
}
