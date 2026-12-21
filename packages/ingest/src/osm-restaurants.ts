/**
 * Refresh the restaurant snapshot from OpenStreetMap.
 * Tries public Overpass mirrors, then stops. A Geofabrik extract needs osmium, which this
 * environment may not have. The site reads the committed JSON, so a failed refresh leaves the
 * last good snapshot in place.
 *
 * Run: pnpm --filter @midar/ingest exec tsx src/osm-restaurants.ts
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

const MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];

const QUERY = `[out:json][timeout:90];
area["ISO3166-1"="IS"]["admin_level"="2"]->.a;
(
  nwr["amenity"="restaurant"]["name"]["website"](area.a);
  nwr["amenity"="restaurant"]["name"]["contact:website"](area.a);
);
out tags center;`;

const SOCIAL = ["facebook.com", "instagram.com", "tripadvisor.", "google.", "goo.gl", "linktr.ee"];

type Element = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

async function fetchMirror(url: string): Promise<Element[]> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "User-Agent": "midar-ingest/0.1", "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ data: QUERY }),
    signal: AbortSignal.timeout(100_000),
  });
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  const body = (await res.json()) as { elements?: Element[] };
  return body.elements ?? [];
}

function websiteOf(tags: Record<string, string>): string | null {
  const raw = (tags.website || tags["contact:website"] || "").trim();
  if (!raw) return null;
  const site = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const host = new URL(site).hostname;
    if (!host || SOCIAL.some((part) => host.includes(part))) return null;
    return site;
  } catch {
    return null;
  }
}

async function main() {
  let elements: Element[] | null = null;
  let via = "";
  for (const mirror of MIRRORS) {
    try {
      elements = await fetchMirror(mirror);
      via = mirror;
      break;
    } catch (error) {
      console.error(String(error));
    }
  }
  if (!elements) {
    console.error("No Overpass mirror answered. A Geofabrik Iceland extract can be processed with osmium when that tool is installed. Snapshot left unchanged.");
    process.exitCode = 1;
    return;
  }
  const places = elements.flatMap((element) => {
    const tags = element.tags ?? {};
    const name = tags.name?.trim();
    const website = websiteOf(tags);
    if (!name || !website) return [];
    return [{
      id: `${element.type}/${element.id}`,
      name,
      website,
      street: tags["addr:street"] ?? null,
      housenumber: tags["addr:housenumber"] ?? null,
      postcode: tags["addr:postcode"] ?? null,
      city: tags["addr:city"] ?? null,
      cuisine: tags.cuisine ?? null,
      phone: tags.phone ?? tags["contact:phone"] ?? null,
      openingHours: tags.opening_hours ?? null,
      lat: element.lat ?? element.center?.lat ?? null,
      lon: element.lon ?? element.center?.lon ?? null,
    }];
  });
  places.sort((a, b) => (a.city || "Ý").localeCompare(b.city || "Ý", "is") || a.name.localeCompare(b.name, "is"));
  const out = resolve(import.meta.dirname, "../../../apps/events/src/data/restaurants.json");
  writeFileSync(out, JSON.stringify({ source: "OpenStreetMap", license: "ODbL", extracted: new Date().toISOString().slice(0, 10), via, places }, null, 2));
  console.log(`wrote ${places.length} restaurants from ${via}`);
}

await main();
