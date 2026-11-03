"use client";

import { LngLatBounds, Map as MapLibreMap, Marker, NavigationControl, Popup, setWorkerUrl, type StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { version as maplibreVersion } from "maplibre-gl/package.json";
import { useEffect, useRef } from "react";

// The bundler does not emit MapLibre's worker chunk; app/maplibre-worker.js/route.ts serves it instead.
setWorkerUrl(`/maplibre-worker.js?v=${maplibreVersion}`);

export type MapPoint = {
  id: string;
  lat: number;
  lng: number;
  title: string;
  /** Lines under the title in the popup. Plain text, escaped. */
  lines?: string[];
  href?: string;
};

const OSM_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
};

// Iceland, for an empty map.
const ICELAND: [number, number, number, number] = [-24.6, 63.2, -13.4, 66.6];

function popupNode(p: MapPoint): HTMLElement {
  const root = document.createElement("div");
  root.className = "text-sm text-[#15120e]";
  const title = document.createElement(p.href ? "a" : "strong");
  title.textContent = p.title;
  title.className = "font-semibold";
  if (p.href) (title as HTMLAnchorElement).href = p.href;
  root.append(title);
  for (const line of p.lines ?? []) {
    const el = document.createElement("div");
    el.textContent = line;
    root.append(el);
  }
  return root;
}

export default function MapView({ points, className, zoom = 13 }: { points: MapPoint[]; className?: string; zoom?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const map = new MapLibreMap({
      container: ref.current,
      style: OSM_STYLE,
      bounds: points.length === 0 ? ICELAND : undefined,
      center: points.length === 1 ? [points[0]!.lng, points[0]!.lat] : undefined,
      zoom: points.length === 1 ? zoom : undefined,
      cooperativeGestures: true,
      attributionControl: { compact: true },
    });
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");

    for (const p of points) {
      new Marker({ color: "#c2321b" })
        .setLngLat([p.lng, p.lat])
        .setPopup(new Popup({ offset: 24 }).setDOMContent(popupNode(p)))
        .addTo(map);
    }
    if (points.length > 1) {
      const b = new LngLatBounds();
      points.forEach((p) => b.extend([p.lng, p.lat]));
      map.fitBounds(b, { padding: 48, maxZoom: 14, duration: 0 });
    }
    return () => map.remove();
  }, [points, zoom]);

  return <div ref={ref} className={className} role="region" aria-label="Kort" />;
}
