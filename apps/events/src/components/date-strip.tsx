import { t, type Lang } from "@/lib/i18n";
import { formatDayNumber, formatMonth, formatWeekday, nextDays, parseDay, type WhenKey } from "@/lib/time";
import { Link } from "./lang";
import { SegmentedTabs } from "./segmented-tabs";
import { cn } from "./ui";

/**
 * The date strip (DESIGN.md §5): "Í kvöld", "Um helgina", then 14 day tiles. Pure links; the page
 * decides what `hrefFor` returns so the strip works on every listing. `available` dims days with
 * nothing on.
 */
export function DateStrip({
  lang,
  selectedDay,
  selectedWhen,
  hrefFor,
  available,
  now = new Date(),
  showAny = true,
  cinema = false,
  emptyToday = false,
  className,
}: {
  lang: Lang;
  selectedDay?: string;
  selectedWhen?: WhenKey;
  hrefFor: (sel: { day?: string; when?: WhenKey }) => string;
  available?: Set<string>;
  now?: Date;
  showAny?: boolean;
  /** Cinema row: today, tomorrow, weekdays, and the weekend. No duplicate today tile. */
  cinema?: boolean;
  /** Today has no showings, so Í dag is not the current day and the strip does not pretend it is. */
  emptyToday?: boolean;
  className?: string;
}) {
  const s = t(lang).dateStrip;
  const days = nextDays(now, 14);
  const today = days[0]!;
  const tileBase = "flex h-14 min-w-[3.25rem] shrink-0 flex-col items-center justify-center rounded-sm border px-2 leading-none transition-colors duration-150";
  const active = "border-ink bg-ink text-paper";
  const idle = "border-line-strong bg-paper-2 text-ink hover:bg-paper-3";
  const tomorrow = days[1]!;
  const dayNum = (day: string) => formatDayNumber(parseDay(day), lang).replace(/\.$/, "");
  const todayActive = !emptyToday && (selectedWhen === "idag" || (!cinema && selectedDay === today));
  const tomorrowActive = cinema ? selectedDay === tomorrow : selectedWhen === "amorgun" || selectedDay === tomorrow;
  return (
    <nav aria-label={s.label} className={cn("flex flex-col gap-3", className)}>
      <div className="flex flex-wrap items-center gap-2">
        {showAny && !cinema ? (
          <Link href={hrefFor({})} aria-current={!selectedDay && !selectedWhen ? "true" : undefined} className={cn("inline-flex h-12 min-w-12 items-center justify-center rounded-[12px] px-3 text-sm font-semibold", !selectedDay && !selectedWhen ? "bg-ink text-paper" : "text-ink-2")}>
            {s.any}
          </Link>
        ) : null}
        <SegmentedTabs
          label={s.label}
          className="w-full min-[820px]:w-auto min-[820px]:min-w-[280px]"
          tabs={[
            { href: hrefFor({ when: "idag" }), text: `${s.today} ${dayNum(today)}`, active: todayActive },
            { href: cinema ? hrefFor({ day: tomorrow }) : hrefFor({ when: "amorgun" }), text: `${s.tomorrow} ${dayNum(tomorrow)}`, active: tomorrowActive },
            { href: hrefFor({ when: "helgin" }), text: lang === "en" ? "Weekend" : s.weekend, active: selectedWhen === "helgin" },
          ]}
        />
      </div>
      <div className="rail -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      {days.slice(cinema ? 2 : 1).map((day, i) => {
        const d = parseDay(day);
        const isActive = selectedDay === day;
        const empty = available ? !available.has(day) : false;
        return (
          <Link
            key={day}
            href={hrefFor({ day })}
            aria-current={isActive ? "true" : undefined}
            className={cn(tileBase, isActive ? active : idle, empty && !isActive && "border-dashed")}
          >
            <span className={cn("text-[10px] font-semibold uppercase tracking-wider", isActive ? "text-paper/80" : "text-ink-2")}>{formatWeekday(d, lang).replace(".", "")}</span>
            <span className="display mt-1 text-lg tabular-nums">{formatDayNumber(d, lang).replace(".", "")}</span>
            {d.getUTCDate() === 1 || i === 0 || day === today ? <span className={cn("text-[10px]", isActive ? "text-paper/80" : "text-ink-3")}>{formatMonth(d, lang).replace(".", "")}</span> : <span className="text-[10px] text-transparent">.</span>}
          </Link>
        );
      })}
      </div>
    </nav>
  );
}
