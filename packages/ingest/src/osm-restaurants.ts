/**
 * Refresh the restaurant snapshot from the Geofabrik Iceland extract.
 * The extract is the official regional file. osmium filters restaurants and writes GeoJSON.
 * Official Overpass (overpass-api.de) is tried only if the extract cannot be processed, with retries.
 * Unofficial mirrors are not used. A failed refresh leaves the committed snapshot unchanged.
 *
 * Run: pnpm --filter @midar/ingest exec tsx src/osm-restaurants.ts
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const EXTRACT = "https://download.geofabrik.de/europe/iceland-latest.osm.pbf";
const OVERPASS = "https://overpass-api.de/api/interpreter";
const SOCIAL = ["facebook.com", "instagram.com", "tripadvisor.", "google.", "goo.gl", "linktr.ee"];

type Place = {
  id: string;
  name: string;
  website: string;
  street: string | null;
  housenumber: string | null;
  postcode: string | null;
  city: string | null;
  cuisine: string | null;
  phone: string | null;
  openingHours: string | null;
  lat: number | null;
  lon: number | null;
};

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

function placeFrom(id: string, tags: Record<string, string>, lat: number | null, lon: number | null): Place | null {
  const name = tags.name?.trim();
  const website = websiteOf(tags);
  if (!name || !website) return null;
  return {
    id,
    name,
    website,
    street: tags["addr:street"] ?? null,
    housenumber: tags["addr:housenumber"] ?? null,
    postcode: tags["addr:postcode"] ?? null,
    city: tags["addr:city"] ?? null,
    cuisine: tags.cuisine ?? null,
    phone: tags.phone ?? tags["contact:phone"] ?? null,
    openingHours: tags.opening_hours ?? null,
    lat,
    lon,
  };
}

function fromExtract(): { via: string; places: Place[] } {
  execFileSync("osmium", ["--version"], { stdio: "ignore" });
  const dir = mkdtempSync(join(tmpdir(), "midar-osm-"));
  const pbf = join(dir, "iceland.osm.pbf");
  const filtered = join(dir, "restaurants.osm.pbf");
  const geojson = join(dir, "restaurants.geojson");
  execFileSync("curl", ["-fsSL", "-A", "midar-ingest/0.1", "-o", pbf, EXTRACT], { stdio: "inherit" });
  execFileSync("osmium", ["tags-filter", pbf, "nwr/amenity=restaurant", "-o", filtered, "--overwrite"]);
  execFileSync("osmium", ["export", filtered, "-o", geojson, "--overwrite", "-f", "geojson"]);
  const collection = JSON.parse(readFileSync(geojson, "utf8")) as {
    features: { id?: string; properties?: Record<string, string>; geometry?: { type: string; coordinates: number[] } }[];
  };
  const places = collection.features.flatMap((feature) => {
    const tags = feature.properties ?? {};
    const coords = feature.geometry?.type === "Point" ? feature.geometry.coordinates : null;
    const place = placeFrom(String(feature.id ?? tags["@id"] ?? ""), tags, coords ? coords[1]! : null, coords ? coords[0]! : null);
    return place ? [place] : [];
  });
  return { via: EXTRACT, places };
}

async function fromOverpass(): Promise<{ via: string; places: Place[] }> {
  const query = `[out:json][timeout:90];
area["ISO3166-1"="IS"]["admin_level"="2"]->.a;
(
  nwr["amenity"="restaurant"]["name"]["website"](area.a);
  nwr["amenity"="restaurant"]["name"]["contact:website"](area.a);
);
out tags center;`;
  let last = "";
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(OVERPASS, {
        method: "POST",
        headers: { "User-Agent": "midar-ingest/0.1", "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(100_000),
      });
      if (!res.ok) throw new Error(`${OVERPASS} ${res.status}`);
      const body = (await res.json()) as { elements?: { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }[] };
      const places = (body.elements ?? []).flatMap((element) => {
        const place = placeFrom(`${element.type}/${element.id}`, element.tags ?? {}, element.lat ?? element.center?.lat ?? null, element.lon ?? element.center?.lon ?? null);
        return place ? [place] : [];
      });
      return { via: OVERPASS, places };
    } catch (error) {
      last = String(error);
      console.error(`overpass attempt ${attempt}: ${last}`);
      await new Promise((resolveWait) => setTimeout(resolveWait, attempt * 2000));
    }
  }
  throw new Error(last || "official Overpass failed");
}

async function main() {
  let result: { via: string; places: Place[] };
  try {
    result = fromExtract();
  } catch (error) {
    console.error(`Geofabrik extract failed: ${String(error)}`);
    result = await fromOverpass();
  }
  if (result.places.length === 0) throw new Error("restaurant extract was empty; snapshot left unchanged");
  result.places.sort((a, b) => (a.city || "Ý").localeCompare(b.city || "Ý", "is") || a.name.localeCompare(b.name, "is"));
  const out = resolve(import.meta.dirname, "../../../apps/events/src/data/restaurants.json");
  writeFileSync(out, JSON.stringify({ source: "OpenStreetMap", license: "ODbL", extracted: new Date().toISOString().slice(0, 10), via: result.via, places: result.places }, null, 2) + "\n");
  console.log(`wrote ${result.places.length} restaurants from ${result.via}`);
}

await main();
