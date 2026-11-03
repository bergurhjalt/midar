import type { EventSummary } from "@/server/data/events";
import { EventCard, EventCardSkeleton } from "./event-card";
import { Rail, SectionHeader } from "./ui";

export function EventRail({
  title,
  href,
  events,
  priority = false,
  empty,
}: {
  title: string;
  href?: string;
  events: EventSummary[];
  priority?: boolean;
  /** Shown instead of hiding the section when there's nothing to list. */
  empty?: React.ReactNode;
}) {
  if (events.length === 0 && !empty) return null;
  const id = `rail-${title.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="mt-12">
      <SectionHeader id={id} title={title} href={events.length ? href : undefined} />
      {events.length === 0 ? (
        empty
      ) : (
        <Rail label={title}>
          {events.map((e, i) => (
            <li key={e.id} className="w-[78%] shrink-0 sm:w-[300px]">
              <EventCard event={e} priority={priority && i < 2} sizes="(min-width: 640px) 300px, 78vw" />
            </li>
          ))}
        </Rail>
      )}
    </section>
  );
}

export function EventRailSkeleton() {
  return (
    <div className="mt-12" aria-hidden>
      <div className="mb-4 h-8 w-48 animate-pulse rounded bg-surface-2" />
      <div className="flex gap-4 overflow-hidden">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="w-[78%] shrink-0 sm:w-[300px]">
            <EventCardSkeleton />
          </div>
        ))}
      </div>
    </div>
  );
}
