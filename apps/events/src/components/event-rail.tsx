import type { ReactNode } from "react";
import { t, type Lang } from "@/lib/i18n";
import { groupListings } from "@/lib/group-listings";
import type { EventSummary } from "@/server/data/events";
import { EventCard } from "./cards/event-card";
import { Rail, SectionHeader, cn } from "./ui";

/** A horizontal rail of cards under a display title. Match and exhibition cards take a wider slot. */
export function EventRail({
  title,
  href,
  events,
  lang,
  priority = false,
  empty,
  ink,
  eyebrow,
  now,
  className,
}: {
  title: string;
  href?: string;
  events: EventSummary[];
  lang: Lang;
  priority?: boolean;
  /** Shown instead of hiding the section when there's nothing to list. */
  empty?: ReactNode;
  ink?: string;
  eyebrow?: string;
  now?: Date;
  className?: string;
}) {
  const grouped = groupListings(events);
  if (grouped.length === 0 && !empty) return null;
  const id = `rail-${title.toLowerCase().replace(/[^a-z0-9áðéíóúýþæö]+/g, "-")}`;
  return (
    <section aria-labelledby={id} className={cn("mt-14", className)}>
      <SectionHeader id={id} title={title} href={grouped.length ? href : undefined} linkLabel={t(lang).seeAll} ink={ink} eyebrow={eyebrow} />
      {grouped.length === 0 ? (
        empty
      ) : (
        <Rail label={title}>
          {grouped.map((e, i) => {
            const wide = e.kind === "match" || e.kind === "exhibition" || e.kind === "programme";
            return (
              <li key={e.id} className={cn("shrink-0", wide ? "w-[86%] sm:w-[360px]" : e.kind === "film" ? "w-[44%] sm:w-[190px]" : "w-[62%] sm:w-[240px]")}>
                <EventCard event={e} lang={lang} priority={priority && i < 2} sizes={wide ? "(min-width: 640px) 360px, 86vw" : "(min-width: 640px) 240px, 62vw"} now={now} />
              </li>
            );
          })}
        </Rail>
      )}
    </section>
  );
}
