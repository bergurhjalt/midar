"use client";

import { Children, useState, type ReactNode } from "react";
import { cn } from "./ui";

/** Tonight / tomorrow / weekend. Tabs on a phone, three columns from 820 px. */
export function DoColumns({ labels, children }: { labels: string[]; children: ReactNode }) {
  const items = Children.toArray(children);
  const [active, setActive] = useState(0);
  return (
    <div>
      <div role="tablist" className="mb-2 grid gap-1 rounded-[16px] bg-paper-2 p-1 min-[820px]:hidden" style={{ gridTemplateColumns: `repeat(${labels.length}, minmax(0, 1fr))` }}>
        {labels.map((label, i) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={active === i}
            onClick={() => setActive(i)}
            className={cn(
              "inline-flex h-10 items-center justify-center rounded-[12px] px-2 text-sm font-semibold",
              active === i ? "bg-ink text-paper" : "text-ink",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={cn("grid gap-8", labels.length > 2 ? "min-[820px]:grid-cols-3" : "min-[820px]:grid-cols-2")}>
        {items.map((child, i) => (
          <div key={labels[i] ?? i} className={i === active ? "block" : "hidden min-[820px]:block"}>
            {child}
          </div>
        ))}
      </div>
    </div>
  );
}
