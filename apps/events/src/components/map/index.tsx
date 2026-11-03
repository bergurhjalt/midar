"use client";

import dynamic from "next/dynamic";
import type { MapPoint } from "./map-view";

export type { MapPoint };

/** MapLibre is ~800 kB; load it only on pages that show a map, and only in the browser. */
export const LazyMap = dynamic(() => import("./map-view"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-surface-2" aria-hidden />,
});
