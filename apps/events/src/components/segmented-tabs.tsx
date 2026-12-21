import { Link } from "./lang";
import { cn } from "./ui";

export type SegmentTab = { href: string; text: string; active: boolean };

/** The home time control: one rounded row of links. The current one uses aria-current. */
export function SegmentedTabs({ label, tabs, className }: { label: string; tabs: SegmentTab[]; className?: string }) {
  return (
    <nav
      aria-label={label}
      className={cn("grid h-12 shrink-0 rounded-[16px] border border-line-strong bg-paper-2 p-0.5", className)}
      style={{ gridTemplateColumns: `repeat(${Math.max(tabs.length, 1)}, minmax(0, 1fr))` }}
    >
      {tabs.map((tab) => (
        <Link
          key={tab.href + tab.text}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "inline-flex h-12 items-center justify-center whitespace-nowrap rounded-[12px] px-3 text-sm font-semibold",
            tab.active ? "bg-ink text-paper" : "text-ink",
          )}
        >
          {tab.text}
        </Link>
      ))}
    </nav>
  );
}
