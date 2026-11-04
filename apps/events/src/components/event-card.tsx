import Image from "next/image";
import { categoryName, eventTitle, t, type Lang } from "@/lib/i18n";
import { imageProps } from "@/lib/images";
import type { EventSummary } from "@/server/data/events";
import { formatPrice } from "@/lib/format";
import { formatDate, formatWhen } from "@/lib/time";
import { EventArt } from "./event-art";
import { Link } from "./lang";
import { Badge, cn } from "./ui";
import { SaveButton } from "./saved";

export function EventCard({
  event,
  lang,
  priority = false,
  className,
  sizes = "(min-width: 1024px) 25vw, (min-width: 640px) 45vw, 85vw",
}: {
  event: EventSummary;
  lang: Lang;
  priority?: boolean;
  className?: string;
  sizes?: string;
}) {
  const s = t(lang);
  const title = eventTitle(event, lang);
  const price = formatPrice(event.priceMin, event.priceMax, event.isFree, lang);
  const badge = event.allSoldOut ? (
    <Badge tone="solid">{s.soldOut}</Badge>
  ) : event.onSaleAt ? (
    <Badge tone="solid">{s.onSaleFrom(formatDate(event.onSaleAt, lang))}</Badge>
  ) : event.isNew ? (
    <Badge tone="accent">{s.newOnSale}</Badge>
  ) : null;

  return (
    <article className={cn("group relative flex flex-col", className)}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-surface-2">
        {event.imageUrl ? (
          <Image
            {...imageProps(event.imageUrl)}
            alt=""
            fill
            sizes={sizes}
            priority={priority}
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <EventArt
            category={event.categorySlug}
            labelText={event.categorySlug && lang === "en" ? categoryName({ slug: event.categorySlug, name: "" }, lang) || undefined : undefined}
          />
        )}
        {badge ? <div className="absolute left-3 top-3">{badge}</div> : null}
        <div className="absolute right-2 top-2 z-10">
          <SaveButton eventId={event.id} title={title} variant="overlay" />
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-1">
        <p className="text-sm font-semibold text-accent">
          {formatWhen(event.nextStart, undefined, lang)}
          {event.occurrenceCount > 1 ? <span className="font-normal text-muted"> · {s.showings(event.occurrenceCount)}</span> : null}
        </p>
        <h3 className="font-display text-lg font-bold leading-snug tracking-tight">
          <Link href={`/vidburdir/${event.slug}`} className="after:absolute after:inset-0 after:content-['']">
            {title}
          </Link>
        </h3>
        <p className="text-sm text-muted">
          {[event.venueName, event.venueCity].filter(Boolean).join(" · ")}
          {price ? <span className="text-fg"> · {price}</span> : null}
        </p>
      </div>
    </article>
  );
}

export function EventGrid({ events, lang, priorityCount = 0 }: { events: EventSummary[]; lang: Lang; priorityCount?: number }) {
  return (
    <ul className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {events.map((e, i) => (
        <li key={e.id}>
          <EventCard event={e} lang={lang} priority={i < priorityCount} />
        </li>
      ))}
    </ul>
  );
}
