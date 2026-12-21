"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useLang } from "@/components/lang";
import type { MapPoint } from "./map-view";

export type { MapPoint };

const MapView = dynamic(() => import("./map-view"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-paper-2" aria-hidden />,
});

type MapProps = {
  points: MapPoint[];
  zoom?: number;
  className?: string;
};

/** MapLibre is large. The map loads only after the visitor asks to see it. */
export function LazyMap(props: MapProps) {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button
        type="button"
        className="flex h-full min-h-12 w-full items-center justify-center bg-paper-2 px-4 text-sm font-semibold text-ink"
        onClick={() => setOpen(true)}
      >
        {lang === "en" ? "Show map" : "Sýna kort"}
      </button>
    );
  }
  return <MapView {...props} />;
}
