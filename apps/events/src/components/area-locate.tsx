"use client";

import type { Lang } from "@/lib/locale";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { say } from "@/lib/say";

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

export function AreaLocate({ lang, query }: { lang: Lang; query: string }) {
  const router = useRouter();
  const [note, setNote] = useState<string | null>(null);
  return (
    <div className="contents lg:contents">
      <button
        type="button"
        className="inline-flex h-12 items-center rounded-sm border border-line-strong px-3 text-sm font-semibold"
        onClick={() => {
          if (!navigator.geolocation) {
            setNote(say(lang, "Staðsetning er ekki í boði. Sýni Reykjavík.", "Location is not available. Showing Reykjavík."));
            return;
          }
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const town = nearestTown(pos.coords.latitude, pos.coords.longitude);
              const params = new URLSearchParams(query);
              params.set("svaedi", town);
              router.push(`${lang === "en" ? "/en/ideas" : "/hugmyndir"}?${params.toString()}`);
            },
            () => setNote(say(lang, "Staðsetning var ekki leyfð. Sýni Reykjavík.", "Location was not shared. Showing Reykjavík.")),
          );
        }}
      >
        {say(lang, "Nota svæðið mitt", "Use my area")}
      </button>
      {note ? <p className="mt-2 text-sm text-ink-2">{note}</p> : null}
    </div>
  );
}
