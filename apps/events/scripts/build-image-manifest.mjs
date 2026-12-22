import { readFileSync, existsSync, readdirSync, writeFileSync } from "fs";
import pg from "pg";

for (const file of ["/workspace/.env", "/workspace/apps/events/.env"]) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
  }
}

const CREDIT = {
  "images.markus.live": "Sambíóin",
  "cdn.taposapp.com": "Smárabíó",
  "laugarasbio.is": "Laugarásbíó",
  "hvirfill.reykjavik.is": "Hvirfill",
  "cdn.tixly.com": "Tix",
  "tix-prod-cdn.s3.eu-west-1.amazonaws.com": "Tix",
  "www.graenihatturinn.is": "Græni hatturinn",
};
function creditOf(value) {
  if (!value) return "miðar";
  const host = value.replace(/^www\./, "").toLowerCase();
  return CREDIT[host] ?? CREDIT[value] ?? value;
}
function norm(value) {
  return value.trim().toLocaleLowerCase("is").replace(/\s+/g, " ");
}
function urlKey(value) {
  if (!value) return null;
  const trimmed = value.trim();
  try {
    const url = new URL(trimmed);
    url.hash = "";
    return url.toString().replace(/\/$/, "");
  } catch {
    return trimmed;
  }
}

const mediaRoot = "/workspace/apps/events/public/media";
const dirs = new Set(readdirSync(mediaRoot));
const generic = new Set(
  [...readFileSync("/workspace/apps/events/src/lib/generic-restaurant-images.ts", "utf8").matchAll(/"([^"]+\.webp)"/g)].map((m) => m[1]),
);

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const images = await client.query(`
  select i.id, i.variants, i.width, i.height, i.credit, i.source_url
  from images i where i.status = 'ok'
`);
const events = await client.query(`
  select e.slug, e.title, e.url, e.image_url, e.image_id, f.key as film_key,
    s.url as source_url, s.source_name, s.external_id
  from events e
  left join films f on f.id = e.film_id
  left join lateral (
    select url, source_name, external_id from sources
    where event_id = e.id and url is not null
    order by last_seen_at desc nulls last limit 1
  ) s on true
  where e.image_id is not null or e.image_url is not null or f.poster_image_id is not null
`);
const films = await client.query(`select key, title, poster_image_id from films where poster_image_id is not null`);
await client.end();

const byId = new Map(images.rows.map((row) => [row.id, row]));
const manifestImages = {};
function addImage(row) {
  if (!row?.variants || !Array.isArray(row.variants)) return null;
  const width = row.width ?? 0;
  const height = row.height ?? 0;
  if (width > 0 && width < 600) return null;
  if (width > 0 && height > 0 && width / height > 2.5) return null;
  const variants = row.variants
    .filter((v) => v && typeof v.url === "string" && v.url.startsWith("/media/") && v.w >= 160)
    .map((v) => {
      const dir = v.url.split("/")[2];
      return { dir, w: v.w, h: v.h };
    })
    .filter((v) => dirs.has(v.dir) && existsSync(`${mediaRoot}/${v.dir}/${v.w}.webp`));
  if (variants.length === 0) return null;
  const dir = variants[0].dir;
  if (!manifestImages[dir]) {
    const v = [...new Map(variants.map((item) => [item.w, [item.w, item.h]])).values()].sort((a, b) => a[0] - b[0]);
    manifestImages[dir] = { v, credit: creditOf(row.credit || row.source_url), w: width || v.at(-1)[0], h: height || v.at(-1)[1] };
  }
  return dir;
}

const slug = {};
const source = {};
const image = {};
const film = {};
const title = {};
function put(map, key, dir) {
  if (!key || !dir) return;
  if (!map[key]) map[key] = dir;
}
for (const row of events.rows) {
  const stored = byId.get(row.image_id);
  const dir = addImage(stored);
  if (!dir) continue;
  put(slug, row.slug, dir);
  put(title, norm(row.title), dir);
  put(source, urlKey(row.url), dir);
  put(source, urlKey(row.source_url), dir);
  put(image, urlKey(row.image_url), dir);
  if (row.source_name && row.external_id) put(source, `${row.source_name}:${row.external_id}`, dir);
  if (row.film_key) put(film, row.film_key, dir);
}
for (const row of films.rows) {
  const dir = addImage(byId.get(row.poster_image_id));
  if (!dir) continue;
  put(film, row.key, dir);
  put(title, norm(row.title), dir);
}

const restaurant = {};
const bookings = JSON.parse(readFileSync("/workspace/apps/events/src/data/booking-restaurants.json", "utf8"));
for (const place of bookings.places) {
  const file = place.image?.split("/").pop();
  if (!file || generic.has(file) || !place.image?.startsWith("/restaurant-photos/")) continue;
  if (!existsSync(`/workspace/apps/events/public${place.image}`)) continue;
  restaurant[place.id] = place.image;
}

const out = { images: manifestImages, slug, source, image, film, title, restaurant };
writeFileSync("/workspace/apps/events/src/data/image-manifest.json", JSON.stringify(out));
console.log({
  images: Object.keys(manifestImages).length,
  slug: Object.keys(slug).length,
  source: Object.keys(source).length,
  image: Object.keys(image).length,
  film: Object.keys(film).length,
  title: Object.keys(title).length,
  restaurant: Object.keys(restaurant).length,
  bytes: JSON.stringify(out).length,
});
