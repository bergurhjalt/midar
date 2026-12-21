/**
 * Fill postcode and venue kind on the stored booking restaurants.
 * Postcode comes from the Dineout page (zipCode), from a postcode already in the address,
 * or from an OpenStreetMap address point with the same street and house number.
 * A town name alone is never used as a postcode.
 * Venue kind comes from a published Dineout category, a Noona cafe or wine-bar listing,
 * or an OpenStreetMap bakery, cafe or bar tag on the same place.
 */
import { readFile, writeFile } from "node:fs/promises";
import { readFileSync, existsSync, mkdtempSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const UA = "midar-quality/1.0 (+https://midar; booking refresh)";
const FILE = new URL("../src/data/booking-restaurants.json", import.meta.url);
const EXTRACT = "https://download.geofabrik.de/europe/iceland-latest.osm.pbf";
const last = new Map();

async function polite(url) {
  const host = new URL(url).hostname;
  const wait = 1000 - (Date.now() - (last.get(host) ?? 0));
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last.set(host, Date.now());
  return fetch(url, { headers: { "user-agent": UA, accept: "text/html,application/xml" }, redirect: "follow" });
}

function fold(value) {
  return (value ?? "")
    .toLocaleLowerCase("is")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ð/g, "d")
    .replace(/þ/g, "th")
    .replace(/æ/g, "ae")
    .replace(/[^a-z0-9]+/g, "");
}

function parseAddress(address) {
  const raw = (address ?? "").replace(/,?\s*(Ísland|Iceland)\s*$/i, "").trim();
  const post = /\b(\d{3})\b/.exec(raw);
  const postcode = post && Number(post[1]) >= 101 && Number(post[1]) <= 902 ? post[1] : null;
  const withoutPost = postcode ? raw.replace(new RegExp(`\\b${postcode}\\b`), " ").replace(/\s+,/g, ",").replace(/,\s*,/g, ",").replace(/\s+/g, " ").trim() : raw;
  const parts = withoutPost.split(",").map((part) => part.trim()).filter(Boolean);
  const city = parts.length > 1 ? parts.at(-1) : null;
  const line = parts.length > 1 ? parts.slice(0, -1).join(", ") : parts[0] ?? "";
  const numbered = /^(.*\S)\s+(\d+\s*[A-Za-zA-Z]?)$/.exec(line);
  return {
    street: numbered ? numbered[1] : line || null,
    housenumber: numbered ? numbered[2].replace(/\s+/g, "") : null,
    postcode,
    city,
  };
}

function formatAddress(street, housenumber, postcode, city) {
  const line = [street, housenumber].filter(Boolean).join(" ");
  const town = [postcode, city].filter(Boolean).join(" ");
  return [line || null, town || null].filter(Boolean).join(", ");
}

function dineoutCategories(html) {
  const block = /\\"categories\\":\[((?:\\"[^\\"]*\\"(?:,)?)+)\]/.exec(html);
  if (!block) return [];
  return [...block[1].matchAll(/\\"([^\\"]+)\\"/g)].map((m) => m[1]);
}

function kindFromLabels(labels) {
  const folded = labels.map((label) => label.toLocaleLowerCase("is"));
  if (folded.some((label) => label === "bakarí" || label === "bakery")) return "bakari";
  if (folded.some((label) => label === "kaffihús" || label === "cafe" || label === "café")) return "kaffihus";
  if (folded.some((label) => label === "bar" || label === "vínbar" || label === "bjórbar" || label === "wine bar")) return "bar";
  return null;
}

function km(aLat, aLon, bLat, bLon) {
  const toRad = (n) => (n * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function loadOsm() {
  const dir = mkdtempSync(join(tmpdir(), "midar-post-"));
  const pbf = join(dir, "iceland.osm.pbf");
  const addrPbf = join(dir, "addr.osm.pbf");
  const foodPbf = join(dir, "food.osm.pbf");
  const addrJson = join(dir, "addr.geojson");
  const foodJson = join(dir, "food.geojson");
  if (!existsSync("/tmp/midar-osm/iceland.osm.pbf")) {
    const curl = spawnSync("curl", ["-fsSL", "-A", "midar-ingest/0.1", "-o", pbf, EXTRACT], { stdio: "inherit" });
    if (curl.status !== 0) throw new Error("Geofabrik extract download failed");
  } else {
    spawnSync("cp", ["/tmp/midar-osm/iceland.osm.pbf", pbf]);
  }
  spawnSync("osmium", ["tags-filter", pbf, "nwr/addr:postcode", "-o", addrPbf, "--overwrite"], { stdio: "inherit" });
  spawnSync("osmium", ["tags-filter", pbf, "nwr/amenity=restaurant,cafe,bar,pub", "nwr/shop=bakery,pastry", "-o", foodPbf, "--overwrite"], { stdio: "inherit" });
  spawnSync("osmium", ["export", addrPbf, "-o", addrJson, "--overwrite", "-f", "geojson"], { stdio: "inherit" });
  spawnSync("osmium", ["export", foodPbf, "-o", foodJson, "--overwrite", "-f", "geojson"], { stdio: "inherit" });
  const point = (feature) => {
    const g = feature.geometry;
    if (!g) return null;
    if (g.type === "Point") return { lon: g.coordinates[0], lat: g.coordinates[1] };
    if (g.type === "Polygon") {
      const ring = g.coordinates[0];
      return { lon: ring.reduce((s, p) => s + p[0], 0) / ring.length, lat: ring.reduce((s, p) => s + p[1], 0) / ring.length };
    }
    return null;
  };
  const addresses = JSON.parse(readFileSync(addrJson, "utf8")).features.flatMap((feature) => {
    const tags = feature.properties ?? {};
    const at = point(feature);
    if (!at || !tags["addr:postcode"] || !/^\d{3}$/.test(tags["addr:postcode"])) return [];
    return [{ ...at, street: tags["addr:street"] ?? null, housenumber: tags["addr:housenumber"] ?? null, postcode: tags["addr:postcode"], city: tags["addr:city"] ?? null }];
  });
  const food = JSON.parse(readFileSync(foodJson, "utf8")).features.flatMap((feature) => {
    const tags = feature.properties ?? {};
    const at = point(feature);
    if (!at) return [];
    return [{ ...at, name: tags.name ?? null, street: tags["addr:street"] ?? null, housenumber: tags["addr:housenumber"] ?? null, amenity: tags.amenity ?? null, shop: tags.shop ?? null }];
  });
  return { addresses, food };
}

function postcodeFromOsm(place, parsed, addresses) {
  if (!parsed.street || !parsed.housenumber) return null;
  const street = fold(parsed.street);
  const number = fold(parsed.housenumber);
  const hits = addresses.filter((row) => fold(row.street) === street && fold(row.housenumber) === number);
  const near = place.lat != null && place.lon != null ? hits.filter((row) => km(place.lat, place.lon, row.lat, row.lon) <= 0.2) : hits;
  const codes = [...new Set(near.map((row) => row.postcode))];
  return codes.length === 1 ? codes[0] : null;
}

function kindFromOsm(place, parsed, food) {
  const hits = food.filter((row) => {
    if (place.lat == null || place.lon == null) return false;
    if (km(place.lat, place.lon, row.lat, row.lon) > 0.08) return false;
    const placeName = fold(place.name);
    const osmName = fold(row.name);
    const nameHit = osmName && (osmName === placeName || (osmName.length >= 4 && placeName.startsWith(osmName)));
    const addrHit = parsed.street && parsed.housenumber && fold(row.street) === fold(parsed.street) && fold(row.housenumber) === fold(parsed.housenumber) && (!osmName || nameHit);
    return nameHit || addrHit;
  });
  const kinds = new Set(
    hits.map((row) => {
      if (row.shop === "bakery" || row.shop === "pastry") return "bakari";
      if (row.amenity === "cafe") return "kaffihus";
      if (row.amenity === "bar" || row.amenity === "pub") return "bar";
      return null;
    }).filter(Boolean),
  );
  return kinds.size === 1 ? [...kinds][0] : null;
}

async function noonaKinds() {
  const xml = await (await polite("https://noona.is/sitemap.xml")).text();
  const listings = [...xml.matchAll(/<loc>(https:\/\/noona\.is\/n\/food-and-drinks\/(cafe|wineBar)\/[^<]+)<\/loc>/g)];
  const kinds = new Map();
  for (const match of listings) {
    const html = await (await polite(match[1])).text();
    const kind = match[2] === "cafe" ? "kaffihus" : "bar";
    for (const href of html.matchAll(/href="https:\/\/noona\.is\/([a-z0-9-]+)/g)) {
      if (href[1] === "n") continue;
      const prev = kinds.get(href[1]);
      kinds.set(href[1], prev && prev !== kind ? prev : kind);
    }
    process.stdout.write(`noona listing ${match[2]} ${match[1]}\n`);
  }
  return kinds;
}

const snapshot = JSON.parse(await readFile(FILE, "utf8"));
const osm = loadOsm();
const noona = await noonaKinds();

for (const place of snapshot.places) {
  const parsed = parseAddress(place.address);
  let postcode = parsed.postcode;
  let labels = [];
  if (place.provider === "dineout") {
    const res = await polite(place.bookingUrl);
    if (res.ok) {
      const html = await res.text();
      const zip = /\\"zipCode\\":(\d{3})\b/.exec(html)?.[1] ?? /"zipCode":(\d{3})\b/.exec(html)?.[1] ?? null;
      if (zip) postcode = zip;
      labels = dineoutCategories(html);
    }
    process.stdout.write(`dineout ${place.name} ${postcode ?? "-"}\n`);
  }
  if (!postcode) postcode = postcodeFromOsm(place, parsed, osm.addresses);
  const slug = place.bookingUrl.split("/").pop();
  const kind = kindFromLabels(labels) ?? (place.provider === "noona" ? noona.get(slug) ?? null : null) ?? kindFromOsm(place, parsed, osm.food);
  place.postcode = postcode;
  place.kind = kind;
  place.street = parsed.street;
  place.housenumber = parsed.housenumber;
  place.city = parsed.city ?? place.city ?? null;
  place.address = place.city ? formatAddress(parsed.street, parsed.housenumber, postcode, place.city) : [parsed.street, parsed.housenumber].filter(Boolean).join(" ") || place.address;
}

snapshot.extracted = new Date().toISOString().slice(0, 10);
await writeFile(FILE, JSON.stringify(snapshot, null, 2));
const withPost = snapshot.places.filter((place) => place.postcode).length;
const kinds = snapshot.places.reduce((acc, place) => {
  const key = place.kind ?? "veitingastadur";
  acc[key] = (acc[key] ?? 0) + 1;
  return acc;
}, {});
console.log(JSON.stringify({ places: snapshot.places.length, withPost, kinds }));
