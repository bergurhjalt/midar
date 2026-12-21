"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const TOWNS = [
  { name: "Reykjavík", lat: 64.1466, lon: -21.9426 },
  { name: "Kópavogur", lat: 64.112, lon: -21.913 },
  { name: "Hafnarfjörður", lat: 64.067, lon: -21.95 },
  { name: "Akureyri", lat: 65.683, lon: -18.09 },
];

function nearestTown(lat: number, lon: number): string {
  let best = TOWNS[0]!;
  let bestD = Infinity;
  for (const town of TOWNS) {
    const d = (town.lat - lat) ** 2 + (town.lon - lon) ** 2;
    if (d < bestD) {
      best = town;
      bestD = d;
    }
  }
  return best.name;
}

export function AreaLocate({ lang, query }: { lang: "is" | "en"; query: string }) {
  const router = useRouter();
  const [note, setNote] = useState<string | null>(null);
  return (
    <div className="contents lg:contents">
      <button
        type="button"
        className="inline-flex h-12 items-center rounded-sm border border-line-strong px-3 text-sm font-semibold"
        onClick={() => {
          if (!navigator.geolocation) {
            setNote(lang === "en" ? "Location is not available. Showing Reykjavík." : "Staðsetning er ekki í boði. Sýni Reykjavík.");
            return;
          }
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const town = nearestTown(pos.coords.latitude, pos.coords.longitude);
              const params = new URLSearchParams(query);
              params.set("svaedi", town);
              router.push(`${lang === "en" ? "/en/ideas" : "/hugmyndir"}?${params.toString()}`);
            },
            () => setNote(lang === "en" ? "Location was not shared. Showing Reykjavík." : "Staðsetning var ekki leyfð. Sýni Reykjavík."),
          );
        }}
      >
        {lang === "en" ? "Use my area" : "Nota svæðið mitt"}
      </button>
      {note ? <p className="mt-2 text-sm text-ink-2">{note}</p> : null}
    </div>
  );
}
