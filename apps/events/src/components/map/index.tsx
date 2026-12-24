"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useLang } from "@/components/lang";
import { cn } from "@/components/ui";
import type { MapPoint } from "./map-view";
import { say } from "@/lib/say";

export type { MapPoint };

const MapView = dynamic(() => import("./map-view"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-paper-2" aria-hidden />,
});

type MapProps = {
  points: MapPoint[];
  zoom?: number;
  className?: string;
  /** Size of the open map, e.g. "h-72 sm:h-96". */
  frameClassName?: string;
  /** The reader chose the map view (?syn=kort): load it at once. */
  initiallyOpen?: boolean;
  /** Text in the closed bar, e.g. "85 staðir á korti". */
  summary?: string;
};

/** MapLibre is large. Closed, the map is a compact bar; it loads only when the visitor asks to see it. */
export function LazyMap({ frameClassName, initiallyOpen = false, summary, className, ...props }: MapProps) {
  const lang = useLang();
  const [open, setOpen] = useState(initiallyOpen);
  if (!open) {
    return (
      <div className="flex min-h-14 items-center justify-between gap-3 rounded-md border border-line bg-paper-2 px-4 py-1">
        <p className="min-w-0 break-words text-sm text-ink-2">{summary ?? (say(lang, "Kort", "Map"))}</p>
        <button type="button" className="inline-flex min-h-12 shrink-0 items-center text-sm font-semibold underline underline-offset-4" onClick={() => setOpen(true)} aria-expanded={false}>
          {say(lang, "Sýna kort", "Show map")}
        </button>
      </div>
    );
  }
  return (
    <div className={cn("overflow-hidden rounded-md border border-line", frameClassName ?? "h-72 sm:h-96")}>
      <MapView {...props} className={className ?? "h-full w-full"} />
    </div>
  );
}
