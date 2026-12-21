/**
 * Refresh Dineout and Noona booking restaurants from public pages.
 * GET only, identified User-Agent, at least one second between requests to the same host.
 * Facts only. Descriptions are not stored.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

const UA = "midar-quality/1.0 (+https://midar; booking refresh)";
const OUT = new URL("../src/data/booking-restaurants.json", import.meta.url);
const IMG = new URL("../public/restaurant-photos/", import.meta.url);
const last = new Map();

async function polite(url) {
  const host = new URL(url).hostname;
  const wait = 1000 - (Date.now() - (last.get(host) ?? 0));
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last.set(host, Date.now());
  const res = await fetch(url, { headers: { "user-agent": UA, accept: "text/html,application/xml" }, redirect: "follow" });
  return res;
}

function meta(html, prop) {
  const re = new RegExp(`<meta[^>]+(?:property|name)="${prop}"[^>]+content="([^"]+)"`, "i");
  const alt = new RegExp(`<meta[^>]+content="([^"]+)"[^>]+(?:property|name)="${prop}"`, "i");
  return re.exec(html)?.[1] ?? alt.exec(html)?.[1] ?? null;
}

function cleanAddress(address) {
  const parts = address.split(",").map((part) => part.trim()).filter((part) => part && !/^(iceland|ísland)$/i.test(part));
  if (parts.length >= 2 && parts.at(-2).toLocaleLowerCase("is").includes(parts.at(-1).toLocaleLowerCase("is"))) parts.pop();
  return parts.join(", ");
}

function decode(value) {
  return value?.replaceAll("&amp;", "&").replaceAll("&#x27;", "'").replaceAll("&quot;", '"') ?? null;
}

async function dineoutPlaces() {
  const xml = await (await polite("https://www.dineout.is/sitemap.xml")).text();
  const skip = new Set(["search", "nova-dineout", "punchcards", "giftcards", "explore", "takeaway", "events", "venues", "foodhalls", "christmas", "tilbod", "coupons", "terms", "about", "giftcard-terms", "privacy-policy", "download-app", "foodandfun", "en"]);
  const urls = [...xml.matchAll(/<loc>(https:\/\/www\.dineout\.is\/[^/<]+)<\/loc>/g)].map((m) => m[1]).filter((url) => !skip.has(url.split("/").pop()));
  const places = [];
  for (const url of urls) {
    const res = await polite(url);
    if (!res.ok) continue;
    const html = await res.text();
    const title = decode(meta(html, "og:title"));
    if (!title?.startsWith("Dineout | ")) continue;
    const name = title.slice("Dineout | ".length).split(" - ")[0].trim();
    const address = decode(/Staðsetning<\/span><span[^>]*>\s*([^<]+)<\/span>/.exec(html)?.[1]?.trim() ?? null);
    const point = /query=([0-9.]+),(-?[0-9.]+)/.exec(html);
    const image = decode(meta(html, "og:image"));
    const zip = /\\"zipCode\\":(\d{3})\b/.exec(html)?.[1] ?? null;
    const categoryBlock = /\\"categories\\":\[((?:\\"[^\\"]*\\"(?:,)?)+)\]/.exec(html)?.[1] ?? "";
    const categories = [...categoryBlock.matchAll(/\\"([^\\"]+)\\"/g)].map((m) => m[1].toLocaleLowerCase("is"));
    const kind = categories.includes("bakarí") ? "bakari" : categories.includes("kaffihús") ? "kaffihus" : categories.includes("bar") ? "bar" : null;
    if (!name || !address) continue;
    places.push({
      id: `dineout:${url.split("/").pop()}`,
      name,
      provider: "dineout",
      bookingUrl: url,
      address: cleanAddress(address),
      postcode: zip,
      kind,
      lat: point ? Number(point[1]) : null,
      lon: point ? Number(point[2]) : null,
      imageUrl: image,
    });
    process.stdout.write(`dineout ${places.length} ${name}\n`);
  }
  return places;
}

async function noonaPlaces() {
  const xml = await (await polite("https://noona.is/sitemap.xml")).text();
  const listings = [...xml.matchAll(/<loc>(https:\/\/noona\.is\/n\/food-and-drinks[^<]*)<\/loc>/g)].map((m) => m[1]);
  const found = new Set();
  for (const listing of listings) {
    const html = await (await polite(listing)).text();
    for (const match of html.matchAll(/href="(https:\/\/noona\.is\/[a-z0-9-]+)\?/gi)) found.add(match[1]);
  }
  const places = [];
  for (const url of found) {
    const res = await polite(url);
    if (!res.ok) continue;
    const html = await res.text();
    const title = decode(meta(html, "og:title"));
    const name = title?.replace(/\s+-\s+Bókaðu.*$/i, "").trim();
    const address = /"formattedAddress":"([^"]+)"/.exec(html)?.[1] ?? null;
    const lat = /"lat":([0-9.]+)/.exec(html)?.[1];
    const lon = /"lng":(-?[0-9.]+)/.exec(html)?.[1];
    const image = decode(meta(html, "og:image"));
    if (!name || !address) continue;
    places.push({
      id: `noona:${url.split("/").pop()}`,
      name,
      provider: "noona",
      bookingUrl: url,
      address: cleanAddress(decode(address)),
      lat: lat ? Number(lat) : null,
      lon: lon ? Number(lon) : null,
      imageUrl: image,
    });
    process.stdout.write(`noona ${places.length} ${name}\n`);
  }
  return places;
}

async function saveImage(place) {
  if (!place.imageUrl) return null;
  const res = await polite(place.imageUrl);
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  const raw = `/tmp/${place.id.replace(":", "-")}.img`;
  await writeFile(raw, buf);
  const file = `${place.id.replace(":", "-")}.webp`;
  const dest = new URL(file, IMG);
  const conv = spawnSync("ffmpeg", ["-y", "-i", raw, "-vf", "scale=960:-1", "-c:v", "libwebp", "-quality", "74", dest.pathname], { stdio: "ignore" });
  if (conv.status !== 0) return null;
  return `/restaurant-photos/${file}`;
}

await mkdir(IMG, { recursive: true });
const places = [...(await dineoutPlaces()), ...(await noonaPlaces())];
for (const place of places) {
  place.image = await saveImage(place);
  place.imageSource = place.imageUrl;
  delete place.imageUrl;
}
await writeFile(OUT, JSON.stringify({ extracted: new Date().toISOString().slice(0, 10), places }, null, 2));
console.log(`saved ${places.length}`);
