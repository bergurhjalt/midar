import { categoryDef } from "@/lib/categories";
import { formatKr, formatPrice } from "@/lib/format";
import { eventTitle, t, type Lang } from "@/lib/i18n";
import { filePicture, type Picture } from "@/lib/images";
import { formatTime, isAllDay } from "@/lib/time";
import type { EventSummary } from "@/server/data/events";
import { Link } from "./lang";
import { SaveButton } from "./saved";
import { GeneratedPoster } from "./cards/generated-poster";
import { StoredImage } from "./cards/stored-image";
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

function whenChip(event: EventSummary, lang: Lang, now: Date): string {
  if (isAllDay(event.nextStart)) return t(lang).today;
  return formatTime(event.nextStart, lang);
}

export function BleedCard({
  event,
  lang,
  now,
  priority = false,
  className,
  sizes,
  heading = "h3",
}: {
  event: EventSummary;
  lang: Lang;
  now: Date;
  priority?: boolean;
  className?: string;
  sizes: string;
  /** Mosaic cards sit under the page h1, so they are h2. Rail cards sit under a section h2. */
  heading?: "h2" | "h3";
}) {
  const title = eventTitle(event, lang);
  const cat = categoryDef(event.categorySlug);
  const label = cat ? (lang === "en" ? cat.nameEn : cat.name) : null;
  const price = statedPrice(event, lang);
  const place = event.venueName;
  return (
    <article data-card="event" className={cn("group relative overflow-hidden rounded-[16px] bg-ink", className)}>
      {event.picture && !event.picture.fromVenue ? (
        <StoredImage picture={event.picture} sizes={sizes} priority={priority} targetWidth={480} alt="" mark="event" />
      ) : (
        <GeneratedPoster title={title} line={place} category={event.categorySlug} lang={lang} size="hero" />
      )}
      {event.picture && !event.picture.fromVenue ? <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/80 to-transparent" /> : null}
      <div className="absolute right-2 top-2 z-20">
        <SaveButton eventId={event.id} title={title} variant="overlay" />
      </div>
      <Link href={`/vidburdir/${event.slug}`} className="absolute inset-0 z-10" aria-labelledby={`card-${event.id}`} />
      <div className={cn("pointer-events-none absolute inset-x-0 bottom-0 z-10 p-3", event.picture && !event.picture.fromVenue ? "text-white" : "sr-only")}>
        {event.picture && !event.picture.fromVenue && label ? (
          <span className="mb-1 inline-flex max-w-full break-words rounded-full bg-paper px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-ink">
            {label}
          </span>
        ) : null}
        {heading === "h2" ? (
          <h2 id={`card-${event.id}`} className="display line-clamp-3 break-words text-xl leading-tight text-white sm:text-2xl">
            {title}
          </h2>
        ) : (
          <h3 id={`card-${event.id}`} className="display line-clamp-3 break-words text-xl leading-tight text-white sm:text-2xl">
            {title}
          </h3>
        )}
        {place ? <p className="mt-1 break-words text-sm text-white/90">{place}</p> : null}
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex h-7 items-center rounded-full bg-white/20 px-2 font-semibold tabular-nums backdrop-blur">{whenChip(event, lang, now)}</span>
          {price ? <span className="font-semibold">{price}</span> : null}
        </p>
        {event.picture?.credit ? <p className="mt-1 text-[10px] leading-snug text-white/80">{lang === "en" ? "Photo: " : "Mynd: "}{event.picture.credit}</p> : null}
      </div>
    </article>
  );
}

export function CompactRow({ event, lang, now }: { event: EventSummary; lang: Lang; now: Date }) {
  const title = eventTitle(event, lang);
  const price = statedPrice(event, lang);
  return (
    <article data-card="event" className="relative flex items-start gap-2 border-b border-line py-2 last:border-0">
      <div className="relative size-[72px] shrink-0 overflow-hidden rounded-[16px] bg-paper-3">
        {event.picture && !event.picture.fromVenue ? (
          <StoredImage picture={event.picture} sizes="72px" targetWidth={160} alt="" mark="event" />
        ) : (
          <GeneratedPoster title={title} category={event.categorySlug} lang={lang} size="tile" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <h4 className="display break-words text-base leading-snug">
          <Link href={`/vidburdir/${event.slug}`} className="after:absolute after:inset-0 after:content-['']">
            {title}
          </Link>
        </h4>
        {event.venueName ? <p className="break-words text-sm text-ink-2">{event.venueName}</p> : null}
        <p className="mt-1 break-words text-sm">
          <span className="font-semibold tabular-nums">{whenChip(event, lang, now)}</span>
          {price ? <span className="text-ink-2"> · {price}</span> : null}
        </p>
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
    <section className="mt-10" aria-labelledby={label}>
      <div className="mb-4 flex items-end justify-between gap-4">
        <h2 id={label} className="plakat break-words text-2xl sm:text-3xl">
          {title}
        </h2>
        <span className="flex items-center gap-2">
          <RailArrows targetId={label} prevLabel={lang === "en" ? "Previous" : "Fyrri"} nextLabel={lang === "en" ? "Next" : "Næsta"} />
          <Link href={href} className="inline-flex h-12 shrink-0 items-center text-sm font-semibold">
            {seeAll} →
          </Link>
        </span>
      </div>
      <ScrollFade className="rail -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <ul id={label} className="flex gap-2">{children}</ul>
      </ScrollFade>
    </section>
  );
}

export function PosterTile({ event, lang, now }: { event: EventSummary; lang: Lang; now: Date }) {
  const title = eventTitle(event, lang);
  return (
    <li className="w-[148px] shrink-0 snap-start">
      <article data-card="event" className="relative">
        <div className="relative aspect-[2/3] overflow-hidden rounded-[16px] bg-paper-3">
          {event.picture && !event.picture.fromVenue ? (
            <StoredImage picture={event.picture} sizes="148px" targetWidth={320} alt="" mark="event" />
          ) : (
            <GeneratedPoster title={title} line={event.venueName} category="kvikmyndir" lang={lang} />
          )}
          <span className="absolute bottom-2 left-2 inline-flex h-7 items-center rounded-full bg-black/75 px-2 text-xs font-semibold tabular-nums text-white">
            {whenChip(event, lang, now)}
          </span>
        </div>
        <h3 className="mt-2 break-words text-sm font-semibold leading-snug">
          <Link href={`/vidburdir/${event.slug}`} className="after:absolute after:inset-0 after:content-['']">
            {title}
          </Link>
        </h3>
      </article>
    </li>
  );
}

export function restaurantPicture(url: string | null | undefined, credit: string): Picture | null {
  return filePicture(url, credit);
}
