// Adds the in-between widths to pictures shipped in the repo, so a 390 px phone gets a file near its size:
//   public/media/<id>/320.webp and 640.webp (and .avif where the entry has AVIF), listed in src/data/image-manifest.json
//   public/restaurant-photos/480/<file>.webp next to each 960 px restaurant photo (lib/images.ts filePicture)
//   public/venue-photos/<id>-320.webp and -640.webp (lib/venue-photos.ts)
// Idempotent. Run: node apps/events/scripts/add-committed-widths.mjs
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(new URL("../../../packages/ingest/package.json", import.meta.url));
const sharp = require("sharp");
const root = fileURLToPath(new URL("..", import.meta.url));
const manifestPath = `${root}src/data/image-manifest.json`;
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
let files = 0;

for (const [id, entry] of Object.entries(manifest.images)) {
  const have = new Set(entry.v.map(([w]) => w));
  const largest = Math.max(...have);
  const source = `${root}public/media/${id}/${largest}.webp`;
  if (!existsSync(source)) continue;
  for (const w of [320, 640]) {
    if (have.has(w) || w >= largest) continue;
    const base = sharp(source).resize({ width: w, withoutEnlargement: true });
    const webp = await base.clone().webp({ quality: 78, effort: 4 }).toBuffer({ resolveWithObject: true });
    writeFileSync(`${root}public/media/${id}/${webp.info.width}.webp`, webp.data);
    files++;
    if (entry.avif) {
      const avif = await base.clone().avif({ quality: 50, effort: 4 }).toBuffer();
      writeFileSync(`${root}public/media/${id}/${webp.info.width}.avif`, avif);
      files++;
    }
    entry.v.push([webp.info.width, webp.info.height]);
  }
  entry.v.sort((a, b) => a[0] - b[0]);
}
writeFileSync(manifestPath, JSON.stringify(manifest));

const photos = `${root}public/restaurant-photos`;
mkdirSync(`${photos}/480`, { recursive: true });
for (const file of readdirSync(photos)) {
  if (!file.endsWith(".webp")) continue;
  const out = `${photos}/480/${file}`;
  if (existsSync(out)) continue;
  try {
    await sharp(`${photos}/${file}`).resize({ width: 480, withoutEnlargement: true }).webp({ quality: 74, effort: 4 }).toFile(out);
    files++;
  } catch {
    // An empty or broken file (listed in lib/generic-restaurant-images.ts, never shown) has no 480 copy.
    console.warn(`add-committed-widths: skipped unreadable ${file}`);
  }
}

const venues = `${root}public/venue-photos`;
for (const file of readdirSync(venues)) {
  const m = /^(.+)-960\.webp$/.exec(file);
  if (!m) continue;
  for (const w of [320, 640]) {
    const out = `${venues}/${m[1]}-${w}.webp`;
    if (existsSync(out)) continue;
    await sharp(`${venues}/${file}`).resize({ width: w }).webp({ quality: 78, effort: 4 }).toFile(out);
    files++;
  }
}
console.log(`add-committed-widths: wrote ${files} file(s)`);
