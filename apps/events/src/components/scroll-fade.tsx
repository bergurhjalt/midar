"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Fade only the edge that still hides a chip. The fade ignores taps, and wrapping rows have no fade. */
export function ScrollFade({ className, frameClassName, children, wrapFrom = 820, label, arrows = false, prevLabel = "Fyrri", nextLabel = "Næsta", id }: { className?: string; /** Classes for the outer positioned frame (for example a height). */ frameClassName?: string; children: ReactNode; wrapFrom?: number; label?: string; arrows?: boolean; prevLabel?: string; nextLabel?: string; /** For RailArrows in a section header. */ id?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const wraps = window.matchMedia(`(min-width: ${wrapFrom}px)`).matches && getComputedStyle(el).flexWrap === "wrap";
      if (wraps) {
        setEdges({ left: false, right: false });
        return;
      }
      setEdges({
        left: el.scrollLeft > 2,
        right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2,
      });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [wrapFrom]);

  const move = (dir: number) => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.8, 160), behavior: reduce ? "auto" : "smooth" });
  };
  const arrow = "absolute top-1/2 z-20 hidden size-12 -translate-y-1/2 place-items-center rounded-full border border-line-strong bg-paper text-ink shadow-sm min-[820px]:grid";
  return (
    <div className={frameClassName ? `relative ${frameClassName}` : "relative"}>
      {arrows ? (
        <button type="button" className={cnArrow(arrow, "left-1")} onClick={() => move(-1)} aria-label={prevLabel}>
          ‹
        </button>
      ) : null}
      <div ref={ref} id={id} className={className} role={label ? "region" : undefined} aria-label={label}>
        {children}
      </div>
      {arrows ? (
        <button type="button" className={cnArrow(arrow, "right-1")} onClick={() => move(1)} aria-label={nextLabel}>
          ›
        </button>
      ) : null}
      {edges.left ? <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-paper via-paper/80 to-transparent" /> : null}
      {edges.right ? <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-paper via-paper/80 to-transparent" /> : null}
    </div>
  );
}

function cnArrow(base: string, side: string) {
  return `${base} ${side}`;
}

/** 48 px rail controls that sit in the section header, not on top of the cards. */
export function RailArrows({ targetId, prevLabel, nextLabel }: { targetId: string; prevLabel: string; nextLabel: string }) {
  const move = (dir: number) => {
    const el = document.getElementById(targetId);
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.8, 160), behavior: reduce ? "auto" : "smooth" });
  };
  const button = "inline-flex size-12 items-center justify-center rounded-full border border-line-strong bg-paper text-lg text-ink";
  return (
    <span className="hidden gap-2 min-[820px]:inline-flex">
      <button type="button" className={button} onClick={() => move(-1)} aria-label={prevLabel}>
        ‹
      </button>
      <button type="button" className={button} onClick={() => move(1)} aria-label={nextLabel}>
        ›
      </button>
    </span>
  );
}
