"use client";

import { Children, useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "./ui";

/** Tonight / tomorrow / weekend. Tabs on a phone, three columns from 820 px. */
export function DoColumns({ labels, children }: { labels: string[]; children: ReactNode }) {
  const items = Children.toArray(children);
  const [active, setActive] = useState(0);
  const base = useId();
  const onKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const next = event.key === "ArrowRight" ? (index + 1) % labels.length : event.key === "ArrowLeft" ? (index - 1 + labels.length) % labels.length : null;
    if (next == null) return;
    event.preventDefault();
    setActive(next);
    document.getElementById(`${base}-tab-${next}`)?.focus();
  };
  return (
    <div>
      <div role="tablist" className="mb-2 grid gap-2 rounded-[16px] bg-paper-2 p-1 min-[820px]:hidden" style={{ gridTemplateColumns: `repeat(${labels.length}, minmax(0, 1fr))` }}>
        {labels.map((label, i) => (
          <button
            key={label}
            id={`${base}-tab-${i}`}
            type="button"
            role="tab"
            aria-selected={active === i}
            aria-controls={`${base}-panel-${i}`}
            tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(event) => onKey(event, i)}
            className={cn(
              "inline-flex h-12 items-center justify-center rounded-[12px] px-2 text-sm font-semibold",
              active === i ? "bg-ink text-paper" : "text-ink",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={cn("grid gap-8", labels.length > 2 ? "min-[820px]:grid-cols-3" : "min-[820px]:grid-cols-2")}>
        {items.map((child, i) => (
          <div
            key={labels[i] ?? i}
            id={`${base}-panel-${i}`}
            role="tabpanel"
            aria-labelledby={`${base}-tab-${i}`}
            className={i === active ? "block" : "hidden min-[820px]:block"}
          >
            {child}
          </div>
        ))}
      </div>
    </div>
  );
}
