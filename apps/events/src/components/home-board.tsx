import { categoryDef } from "@/lib/categories";
import { formatKr, formatPrice } from "@/lib/format";
import { eventTitle, t, type Lang } from "@/lib/i18n";
import { filePicture, isLandscape, pictureCredit, type Picture } from "@/lib/images";
import { formatTime, formatWhen, timeTbc } from "@/lib/time";
import { formatPlace } from "@/lib/place-name";
import type { EventSummary } from "@/server/data/events";
import { Link } from "./lang";
import { SaveButton } from "./saved";
import { GeneratedPoster } from "./cards/generated-poster";
import { StoredImage } from "./cards/stored-image";
import { CutBadges } from "./cards/cut-badges";
import { ImageCredit } from "./cards/image-credit";
import { RailArrows, ScrollFade } from "./scroll-fade";
import { cn } from "./ui";

export function statedPrice(event: Pick<EventSummary, "priceMin" | "priceMax">, lang: Lang): string | null {
  const n = event.priceMin && event.priceMin > 0 ? event.priceMin : event.priceMax && event.priceMax > 0 ? event.priceMax : null;
  if (!n) return null;
  if (event.priceMin && event.priceMax && event.priceMin > 0 && event.priceMax > 0 && event.priceMin !== event.priceMax) {
    return t(lang).priceFrom(formatKr(event.priceMin, lang));
  }
  return formatPrice(event.priceMin, event.priceMax, false, lang);
}

function whenChip(event: EventSummary, lang: Lang): string {
  if (event.allDay) return timeTbc(lang);
  return formatTime(event.nextStart, lang);
}

function whenLine(event: EventSummary, lang: Lang, now: Date): string {
  return formatWhen(event.nextStart, now, lang, event.allDay);
}

/** The place line, at most two names: a film on in six cinemas reads "Bíó A · Bíó B og 4 fleiri", so a fixed-height card never clips it. */
export function shortPlace(event: Pick<EventSummary, "venueName" | "venueNames">, lang: Lang): string {
  const names = event.venueNames?.length ? event.venueNames : event.venueName ? [event.venueName] : [];
  const line = formatPlace(names, null);
  const parts = line ? line.split(" · ") : [];
  if (parts.length <= 2) return line;
  const more = parts.length - 2;
  return `${parts.slice(0, 2).join(" · ")} ${lang === "en" ? `and ${more} more` : `og ${more} fleiri`}`;
}

/**
 * Title size by length, so a title fits in three lines on a 240 px card without an ellipsis.
 * The card grows instead of cutting a longer title (overflow-clip keeps the aspect box growable).
 */
function titleSize(title: string, large: boolean): string {
  const longest = Math.max(...title.split(/\s+/).map((word) => word.length), 1);
  if (title.length > 56 || longest > 16) return large ? "text-lg sm:text-xl" : "text-base";
  if (title.length > 32 || longest > 12) return large ? "text-xl sm:text-2xl" : "text-lg";
  return large ? "text-2xl sm:text-3xl" : "text-xl";
}

export function BleedCard({
  event,
  lang,
  now,
  priority = false,
  className,
  sizes,
  heading = "h3",
  large = false,
  rail = false,
}: {
  event: EventSummary;
  lang: Lang;
  now: Date;
  priority?: boolean;
  className?: string;
  sizes: string;
  /** Mosaic cards sit under the page h1, so they are h2. Rail cards sit under a section h2. */
  heading?: "h2" | "h3";
  /** The lead mosaic card: larger type. */
  large?: boolean;
  /** A rail card: fixed 4:3, title in two lines, so every card in the row is the same height. */
  rail?: boolean;
}) {
  const title = eventTitle(event, lang);
  const cat = categoryDef(event.categorySlug);
  const label = cat ? (lang === "en" ? cat.nameEn : cat.name) : null;
  const price = statedPrice(event, lang);
  const place = shortPlace(event, lang);
  const photo = Boolean(event.picture && !event.picture.fromVenue);
  const credit = photo ? pictureCredit(event.picture) : null;
  const Heading = heading;
  return (
    <article data-card="event" className={cn("group relative flex flex-col justify-end rounded-md bg-ink", rail ? "min-h-[180px] overflow-visible" : "overflow-clip", className)}>
      {photo ? (
        <StoredImage picture={event.picture!} sizes={sizes} priority={priority} targetWidth={priority ? 640 : 480} alt="" mark="event" />
      ) : (
        <GeneratedPoster title={title} line={place} category={event.categorySlug} lang={lang} size={rail ? "card" : "hero"} clearTop />
      )}
      <div className="absolute right-2 top-2 z-20">
        <SaveButton eventId={event.id} title={title} variant="overlay" />
      </div>
      <Link href={`/vidburdir/${event.slug}`} className="absolute inset-0 z-10" aria-labelledby={`card-${event.id}`} />
      {/* The text sits in the flow on its own scrim: dark under every line, fading out only above the tag. */}
      <div className={cn("pointer-events-none relative z-10 flex flex-col items-start gap-1 px-3 pb-3", rail ? "pt-8" : "pt-12", photo ? "scrim text-white" : "sr-only")}>
        {photo && label ? <span className="rounded-full bg-paper px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-ink">{label}</span> : null}
        {photo && event.cuts?.length ? <CutBadges cuts={event.cuts} lang={lang} /> : null}
        <Heading id={`card-${event.id}`} lang={lang} className={cn("display mt-1 w-full break-words leading-tight text-white", rail ? "text-lg" : titleSize(title, large))}>
          {title}
        </Heading>
        <p className="w-full text-sm font-semibold tabular-nums text-white">{whenLine(event, lang, now)}</p>
        {place ? <p className="w-full break-words text-sm text-white">{place}</p> : null}
        {price ? <p className="w-full text-sm font-semibold text-white">{price}</p> : null}
        {credit ? <p data-credit className="w-full text-[11px] leading-snug text-white">{lang === "en" ? "Photo: " : "Mynd: "}{credit}</p> : null}
      </div>
    </article>
  );
}

export function CompactRow({ event, lang }: { event: EventSummary; lang: Lang; now?: Date }) {
  const title = eventTitle(event, lang);
  const price = statedPrice(event, lang);
  const place = shortPlace(event, lang);
  const photo = event.picture && !event.picture.fromVenue ? event.picture : null;
  return (
    <article data-card="event" className="relative flex items-start gap-3 border-b border-line py-2 last:border-0">
      <div className="relative size-[72px] shrink-0 overflow-hidden rounded-md bg-paper-3">
        {photo ? (
          <StoredImage picture={photo} sizes="72px" targetWidth={160} alt="" mark="event" />
        ) : (
          <GeneratedPoster title={title} category={event.categorySlug} lang={lang} variant="thumb" date={event.nextStart} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <h4 className="display break-words text-base leading-snug">
          <Link href={`/vidburdir/${event.slug}`} className="inline-flex min-h-12 items-center after:absolute after:inset-0 after:content-['']">
            {title}
          </Link>
        </h4>
        <p className="text-sm font-semibold tabular-nums">{whenChip(event, lang)}</p>
        {place || price ? <p className="break-words text-sm text-ink-2">{[place, price].filter(Boolean).join(" · ")}</p> : null}
        {photo && pictureCredit(photo) ? <p data-credit className="text-xs text-ink-2">{lang === "en" ? "Photo: " : "Mynd: "}{pictureCredit(photo)}</p> : null}
      </div>
    </article>
  );
}

export function HomeRail({
  title,
  href,
  label,
  seeAll,
  lang,
  children,
}: {
  title: string;
  href: string;
  label: string;
  seeAll: string;
  lang: Lang;
  children: React.ReactNode;
}) {
  return (
    // Below the fold: content-visibility lets the browser skip laying out (and so lazy-loading the pictures of) a rail until it nears the screen.
    <section className="mt-10 [content-visibility:auto] [contain-intrinsic-size:auto_28rem]" aria-labelledby={label}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <h2 id={label} lang={lang} className="plakat min-w-0 break-words text-2xl sm:text-3xl">
          {title}
        </h2>
        <span className="flex shrink-0 items-center gap-2">
          <RailArrows targetId={`${label}-scroll`} prevLabel={lang === "en" ? "Previous" : "Fyrri"} nextLabel={lang === "en" ? "Next" : "Næsta"} />
          <Link href={href} className="inline-flex h-12 shrink-0 items-center text-sm font-semibold">
            {seeAll} →
          </Link>
        </span>
      </div>
      <ScrollFade id={`${label}-scroll`} className="rail -mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <ul className="flex gap-2">{children}</ul>
      </ScrollFade>
    </section>
  );
}

export function PosterTile({ event, lang, now }: { event: EventSummary; lang: Lang; now: Date }) {
  const title = eventTitle(event, lang);
  const photo = event.picture && !event.picture.fromVenue ? event.picture : null;
  return (
    <li className="w-[148px] shrink-0 snap-start">
      <article data-card="event" className="relative">
        <div className="relative aspect-[2/3] overflow-hidden rounded-md bg-paper-3" style={photo?.dominant ? { background: photo.dominant } : undefined}>
          {photo ? (
            <>
              {/* A 16:9 still is shown whole on its own colour, never cropped into the 2:3 frame. */}
              <StoredImage picture={photo} sizes="148px" targetWidth={320} alt="" mark="event" className={isLandscape(photo) ? "object-contain" : undefined} />
              <ImageCredit text={pictureCredit(photo)} lang={lang} />
            </>
          ) : (
            <GeneratedPoster title={title} category="kvikmyndir" lang={lang} variant="stamp" date={event.nextStart} />
          )}
          {event.cuts?.length ? <CutBadges cuts={event.cuts} lang={lang} className="absolute left-2 top-2" /> : null}
        </div>
        <h3 className="mt-2 break-words text-sm font-semibold leading-snug">
          <Link href={`/vidburdir/${event.slug}`} className="inline-flex min-h-12 items-center after:absolute after:inset-0 after:content-['']">
            {title}
          </Link>
        </h3>
        <p className="mt-1 text-xs font-semibold tabular-nums text-ink-2">{whenLine(event, lang, now)}</p>
      </article>
    </li>
  );
}

export function restaurantPicture(url: string | null | undefined, credit: string): Picture | null {
  return filePicture(url, credit);
}
