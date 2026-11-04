import Image from "next/image";
import Link from "next/link";
import { imageProps } from "@/lib/images";
import { EventArt } from "./event-art";
import type { EventSummary } from "@/server/data/events";
import { formatPrice, plural } from "@/lib/format";
import { formatDate, formatWhen } from "@/lib/time";
import { Badge, cn } from "./ui";
import { SaveButton } from "./saved";

export function EventCard({
  event,
  priority = false,
  className,
  sizes = "(min-width: 1024px) 25vw, (min-width: 640px) 45vw, 85vw",
}: {
  event: EventSummary;
  priority?: boolean;
  className?: string;
  sizes?: string;
}) {
  const price = formatPrice(event.priceMin, event.priceMax, event.isFree);
  const badge = event.allSoldOut ? (
    <Badge tone="solid">Uppselt</Badge>
  ) : event.onSaleAt ? (
    <Badge tone="solid">Í sölu {formatDate(event.onSaleAt)}</Badge>
  ) : event.isNew ? (
    <Badge tone="accent">Nýtt í sölu</Badge>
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
          <EventArt category={event.categorySlug} />
        )}
        {badge ? <div className="absolute left-3 top-3">{badge}</div> : null}
        <div className="absolute right-2 top-2 z-10">
          <SaveButton eventId={event.id} title={event.title} variant="overlay" />
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-1">
        <p className="text-sm font-semibold text-accent">
          {formatWhen(event.nextStart)}
          {event.occurrenceCount > 1 ? (
            <span className="font-normal text-muted">
              {" "}
              · {event.occurrenceCount} {plural(event.occurrenceCount, "sýning", "sýningar")}
            </span>
          ) : null}
        </p>
        <h3 className="font-display text-lg font-bold leading-snug tracking-tight">
          <Link href={`/vidburdir/${event.slug}`} className="after:absolute after:inset-0 after:content-['']">
            {event.title}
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

export function EventGrid({ events, priorityCount = 0 }: { events: EventSummary[]; priorityCount?: number }) {
  return (
    <ul className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {events.map((e, i) => (
        <li key={e.id}>
          <EventCard event={e} priority={i < priorityCount} />
        </li>
      ))}
    </ul>
  );
}

export function EventCardSkeleton() {
  return (
    <div>
      <div className="aspect-[4/3] animate-pulse rounded-2xl bg-surface-2" />
      <div className="mt-3 h-4 w-1/3 animate-pulse rounded bg-surface-2" />
      <div className="mt-2 h-5 w-4/5 animate-pulse rounded bg-surface-2" />
      <div className="mt-2 h-4 w-1/2 animate-pulse rounded bg-surface-2" />
    </div>
  );
}

export function EventGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div aria-busy="true" aria-label="Hleð viðburðum" className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <EventCardSkeleton key={i} />
      ))}
    </div>
  );
}
