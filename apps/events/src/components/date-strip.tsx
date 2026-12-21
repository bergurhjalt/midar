import { t, type Lang } from "@/lib/i18n";
import { formatDayNumber, formatMonth, formatWeekday, nextDays, parseDay, type WhenKey } from "@/lib/time";
import { Link } from "./lang";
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
  className,
}: {
  lang: Lang;
  selectedDay?: string;
  selectedWhen?: WhenKey;
  hrefFor: (sel: { day?: string; when?: WhenKey }) => string;
  available?: Set<string>;
  now?: Date;
  showAny?: boolean;
  className?: string;
}) {
  const s = t(lang).dateStrip;
  const days = nextDays(now, 14);
  const today = days[0]!;
  const tileBase = "flex h-14 min-w-[3.25rem] shrink-0 flex-col items-center justify-center rounded-sm border px-2 leading-none transition-colors duration-150";
  const active = "border-ink bg-ink text-paper";
  const idle = "border-line-strong bg-paper-2 text-ink hover:bg-paper-3";
  const noneSelected = !selectedDay && !selectedWhen;
  return (
    <nav aria-label={s.label} className={cn("rail -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8", className)}>
      {showAny ? (
        <Link href={hrefFor({})} aria-current={noneSelected ? "true" : undefined} className={cn(tileBase, noneSelected ? active : idle)}>
          <span className="text-sm font-semibold">{s.any}</span>
        </Link>
      ) : null}
      <Link href={hrefFor({ when: "idag" })} aria-current={selectedWhen === "idag" ? "true" : undefined} className={cn(tileBase, selectedWhen === "idag" ? active : idle)}>
        <span className="eyebrow text-base">{s.today}</span>
      </Link>
      <Link href={hrefFor({ when: "ikvold" })} aria-current={selectedWhen === "ikvold" ? "true" : undefined} className={cn(tileBase, selectedWhen === "ikvold" ? active : idle)}>
        <span className="eyebrow text-base">{s.tonight}</span>
      </Link>
      <Link href={hrefFor({ when: "helgin" })} aria-current={selectedWhen === "helgin" ? "true" : undefined} className={cn(tileBase, selectedWhen === "helgin" ? active : idle)}>
        <span className="eyebrow text-base">{s.weekend}</span>
      </Link>
      <span aria-hidden className="mx-0.5 w-px shrink-0 self-stretch bg-line" />
      {days.map((day, i) => {
        const d = parseDay(day);
        const isActive = selectedDay === day;
        const empty = available ? !available.has(day) : false;
        return (
          <Link
            key={day}
            href={hrefFor({ day })}
            aria-current={isActive ? "true" : undefined}
            aria-label={`${formatWeekday(d, lang)} ${formatDayNumber(d, lang)}. ${formatMonth(d, lang)}`}
            className={cn(tileBase, isActive ? active : idle, empty && !isActive && "opacity-45")}
          >
            <span className={cn("text-[10px] font-semibold uppercase tracking-wider", isActive ? "text-paper/80" : "text-ink-2")}>{i === 0 ? s.today : i === 1 ? s.tomorrow : formatWeekday(d, lang).replace(".", "")}</span>
            <span className="display mt-1 text-lg tabular-nums">{formatDayNumber(d, lang).replace(".", "")}</span>
            {d.getUTCDate() === 1 || i === 0 || day === today ? <span className={cn("text-[10px]", isActive ? "text-paper/80" : "text-ink-3")}>{formatMonth(d, lang).replace(".", "")}</span> : <span className="text-[10px] text-transparent">.</span>}
          </Link>
        );
      })}
    </nav>
  );
}
