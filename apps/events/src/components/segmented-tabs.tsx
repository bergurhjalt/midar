import { Link } from "./lang";
import { cn } from "./ui";

export type SegmentTab = { href: string; text: string; active: boolean };

/** The home time control: one rounded row, the active tab in ink. */
export function SegmentedTabs({ label, tabs, className }: { label: string; tabs: SegmentTab[]; className?: string }) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn("grid h-10 shrink-0 rounded-[16px] border border-line-strong bg-paper-2 p-0.5", className)}
      style={{ gridTemplateColumns: `repeat(${Math.max(tabs.length, 1)}, minmax(0, 1fr))` }}
    >
      {tabs.map((tab) => (
        <Link
          key={tab.href + tab.text}
          href={tab.href}
          role="tab"
          aria-selected={tab.active}
          className={cn(
            "inline-flex items-center justify-center whitespace-nowrap rounded-[12px] px-3 text-sm font-semibold",
            tab.active ? "bg-ink text-paper" : "text-ink",
          )}
        >
          {tab.text}
        </Link>
      ))}
    </div>
  );
}
