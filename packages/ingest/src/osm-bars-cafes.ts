/**
 * Refresh the bar, pub and cafe snapshot from the Geofabrik Iceland extract.
 * Same method and licence as osm-restaurants.ts: osmium filters the official regional file.
 * Only named places that publish opening_hours are kept, because an after-event step is about
 * being open late. Official Overpass is tried only if the extract cannot be processed.
 *
 * Run: pnpm --filter @midar/ingest exec tsx src/osm-bars-cafes.ts
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const EXTRACT = "https://download.geofabrik.de/europe/iceland-latest.osm.pbf";
const OVERPASS = "https://overpass-api.de/api/interpreter";
const AMENITIES = new Set(["bar", "pub", "cafe"]);

type Place = {
  id: string;
  name: string;
  amenity: "bar" | "pub" | "cafe";
  website: string | null;
  street: string | null;
  housenumber: string | null;
  postcode: string | null;
  city: string | null;
  openingHours: string;
  lat: number | null;
  lon: number | null;
};

function websiteOf(tags: Record<string, string>): string | null {
  const raw = (tags.website || tags["contact:website"] || "").trim();
  if (!raw) return null;
  const site = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const host = new URL(site).hostname;
    return host ? site : null;
  } catch {
    return null;
  }
}

function placeFrom(id: string, tags: Record<string, string>, lat: number | null, lon: number | null): Place | null {
  const name = tags.name?.trim();
  const amenity = tags.amenity;
  const openingHours = tags.opening_hours?.trim();
  if (!name || !openingHours || !amenity || !AMENITIES.has(amenity)) return null;
  return {
    id,
    name,
    amenity: amenity as Place["amenity"],
    website: websiteOf(tags),
    street: tags["addr:street"] ?? null,
    housenumber: tags["addr:housenumber"] ?? null,
    postcode: tags["addr:postcode"] ?? null,
    city: tags["addr:city"] ?? null,
    openingHours,
    lat,
    lon,
  };
}

function fromExtract(pbfPath?: string): { via: string; places: Place[] } {
  execFileSync("osmium", ["--version"], { stdio: "ignore" });
  const dir = mkdtempSync(join(tmpdir(), "midar-osm-bars-"));
  const pbf = pbfPath ?? join(dir, "iceland.osm.pbf");
  const filtered = join(dir, "bars.osm.pbf");
  const geojson = join(dir, "bars.geojson");
  if (!pbfPath) execFileSync("curl", ["-fsSL", "-A", "midar-ingest/0.1", "-o", pbf, EXTRACT], { stdio: "inherit" });
  execFileSync("osmium", ["tags-filter", pbf, "nwr/amenity=bar", "nwr/amenity=pub", "nwr/amenity=cafe", "-o", filtered, "--overwrite"]);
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
  nwr["amenity"="bar"]["name"]["opening_hours"](area.a);
  nwr["amenity"="pub"]["name"]["opening_hours"](area.a);
  nwr["amenity"="cafe"]["name"]["opening_hours"](area.a);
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
    result = fromExtract(process.env.OSM_PBF);
  } catch (error) {
    console.error(`Geofabrik extract failed: ${String(error)}`);
    result = await fromOverpass();
  }
  if (result.places.length === 0) throw new Error("bar and cafe extract was empty; snapshot left unchanged");
  result.places.sort((a, b) => (a.city || "Ý").localeCompare(b.city || "Ý", "is") || a.name.localeCompare(b.name, "is"));
  const out = resolve(import.meta.dirname, "../../../apps/events/src/data/bars-cafes.json");
  writeFileSync(
    out,
    JSON.stringify(
      {
        source: "OpenStreetMap",
        license: "ODbL",
        attribution: "© OpenStreetMap contributors",
        extracted: new Date().toISOString().slice(0, 10),
        via: result.via,
        places: result.places,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(`wrote ${result.places.length} bars, pubs and cafes from ${result.via}`);
}

await main();
