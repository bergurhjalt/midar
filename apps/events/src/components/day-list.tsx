import { inkFor } from "@/lib/categories";
import { t, type Lang } from "@/lib/i18n";
import { formatDayNumber, formatMonth, formatWeekdayLong, parseDay, startOfDay } from "@/lib/time";
import type { DayGroup } from "@/server/data/events";
import { EventGrid } from "./cards/event-card";
import { Link } from "./lang";
import { EmptyState } from "./ui";

/**
 * Day-grouped listing with sticky day headers (DESIGN.md §5). Each group is sorted by importance
 * already; the header carries the weekday in serif italic and a rule in the page's ink.
 */
export function DayList({ groups, lang, ink, now = new Date(), emptyTitle, emptySub, dayHref }: { groups: DayGroup[]; lang: Lang; ink?: string; now?: Date; emptyTitle?: string; emptySub?: string; /** Link to the whole day when a group is capped. */ dayHref?: (day: string) => string }) {
  const s = t(lang);
  if (groups.length === 0) return <EmptyState title={emptyTitle ?? s.dayList.none}>{emptySub ?? s.dayList.noneSub}</EmptyState>;
  const today = startOfDay(now).toISOString().slice(0, 10);
  return (
    <div className="flex flex-col gap-12">
      {groups.map((g) => {
        const d = parseDay(g.day);
        const label = g.day === today ? s.today : g.day === startOfDay(new Date(now.getTime() + 86_400_000)).toISOString().slice(0, 10) ? s.tomorrowShort : formatWeekdayLong(d, lang);
        return (
          <section key={g.day} id={`dagur-${g.day}`} aria-labelledby={`h-${g.day}`} className="scroll-mt-32">
            <div className="sticky top-[6.3rem] z-20 -mx-4 mb-5 bg-paper/95 px-4 pb-2 pt-2 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
              <div className="flex items-baseline gap-3 border-b-2 pb-1.5" style={{ borderColor: ink ?? "var(--ink)" }}>
                <h2 id={`h-${g.day}`} className="plakat text-2xl sm:text-3xl">
                  <span className="eyebrow mr-2 normal-case text-ink-2" style={{ fontSize: "0.6em", letterSpacing: 0 }}>
                    {label}
                  </span>
                  {formatDayNumber(d, lang)} {formatMonth(d, lang).replace(".", "")}
                </h2>
                <span className="ml-auto text-sm text-ink-2">{s.resultsCount(g.total)}</span>
              </div>
            </div>
            <EventGrid events={g.items} lang={lang} day={g.day} now={now} priorityCount={g.day === groups[0]!.day ? 4 : 0} />
            {g.total > g.items.length && dayHref ? (
              <p className="mt-5">
                <Link href={dayHref(g.day)} className="inline-flex h-10 items-center rounded-sm border border-line-strong bg-paper-2 px-4 text-sm font-semibold hover:bg-paper-3">
                  {s.dayList.more(g.total - g.items.length)} · {s.seeAll}
                </Link>
              </p>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

export { inkFor };
