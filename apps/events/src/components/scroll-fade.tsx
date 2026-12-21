"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Fade only the edge that still hides a chip. The fade ignores taps, and wrapping rows have no fade. */
export function ScrollFade({ className, children, wrapFrom = 820, label }: { className?: string; children: ReactNode; wrapFrom?: number; label?: string }) {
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

  return (
    <div className="relative">
      <div ref={ref} className={className} role={label ? "navigation" : undefined} aria-label={label}>
        {children}
      </div>
      {edges.left ? <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-paper to-transparent" /> : null}
      {edges.right ? <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-paper to-transparent" /> : null}
    </div>
  );
}
