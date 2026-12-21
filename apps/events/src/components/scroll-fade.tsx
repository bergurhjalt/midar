"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Horizontal fade only on the side that still has hidden chips. Wide screens wrap, so no fade. */
export function ScrollFade({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      if (window.matchMedia("(min-width: 1024px)").matches) {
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
  }, []);

  const mask =
    edges.left && edges.right
      ? "linear-gradient(to right, transparent, black 16px, black calc(100% - 24px), transparent)"
      : edges.left
        ? "linear-gradient(to right, transparent, black 16px)"
        : edges.right
          ? "linear-gradient(to right, black calc(100% - 24px), transparent)"
          : undefined;

  return (
    <div ref={ref} className={className} style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined}>
      {children}
    </div>
  );
}
