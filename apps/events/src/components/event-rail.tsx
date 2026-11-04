import type { ReactNode } from "react";
import { t, type Lang } from "@/lib/i18n";
import type { EventSummary } from "@/server/data/events";
import { EventCard } from "./event-card";
import { Rail, SectionHeader } from "./ui";

export function EventRail({
  title,
  href,
  events,
  lang,
  priority = false,
  empty,
}: {
  title: string;
  href?: string;
  events: EventSummary[];
  lang: Lang;
  priority?: boolean;
  /** Shown instead of hiding the section when there's nothing to list. */
  empty?: ReactNode;
}) {
  if (events.length === 0 && !empty) return null;
  const id = `rail-${title.toLowerCase().replace(/[^a-z0-9áðéíóúýþæö]+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="mt-12">
      <SectionHeader id={id} title={title} href={events.length ? href : undefined} linkLabel={t(lang).seeAll} />
      {events.length === 0 ? (
        empty
      ) : (
        <Rail label={title}>
          {events.map((e, i) => (
            <li key={e.id} className="w-[78%] shrink-0 sm:w-[300px]">
              <EventCard event={e} lang={lang} priority={priority && i < 2} sizes="(min-width: 640px) 300px, 78vw" />
            </li>
          ))}
        </Rail>
      )}
    </section>
  );
}
