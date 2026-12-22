import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getDb, images, type Database, type ImageVariant } from "@midar/db";
import { asc, eq, sql } from "drizzle-orm";
import { imageStore, localDir, type ImageStore } from "./store";

/**
 * Adds the in-between widths (320 and 640 px) to pictures stored before STORE_WIDTHS had them, so a
 * 390 px phone takes a 640 px file instead of the 960 px one. Each picture is resized from its own
 * largest stored WebP (no new download from the source), written next to the existing files under
 * the same key, and appended to `images.variants`. Idempotent: a row that already has a width is
 * skipped for it. Never upscales, never touches crests (drawn at 40 to 96 px).
 */

export const ADD_WIDTHS = [320, 640];

export type AddWidthsReport = { rows: number; updated: number; files: number; bytes: number; skipped: number; failed: number; dryRun: boolean; store: ImageStore["kind"] };

const isWebp = (v: ImageVariant) => v.url.endsWith(".webp");
const isAvif = (v: ImageVariant) => v.url.endsWith(".avif");

/** "<key>/960.webp" → "<key>", for a /media path or an absolute Blob URL. */
export function variantKey(url: string): string | null {
  const path = url.startsWith("/") ? url : (() => {
    try {
      return new URL(url).pathname;
    } catch {
      return "";
    }
  })();
  const match = /^\/(?:media\/)?(.+)\/\d+\.(?:webp|avif)$/.exec(path);
  return match?.[1] ?? null;
}

/** The widths a row still lacks: below its original width and not stored yet. */
export function missingWidths(variants: ImageVariant[], originalWidth: number | null, widths = ADD_WIDTHS): number[] {
  const have = new Set(variants.filter(isWebp).map((v) => v.w));
  const largest = Math.max(0, ...variants.filter(isWebp).map((v) => v.w));
  return widths.filter((w) => !have.has(w) && w < (originalWidth ?? largest) && w < largest);
}

/**
 * Why this run must not write, or null. Pictures already in Blob (absolute URLs) need the Blob store,
 * resolved by imageStore() exactly as upload-local does; a dry run writes nothing and always may run.
 */
export function storeProblem(rows: ImageVariant[][], store: Pick<ImageStore, "kind" | "reason">, dryRun: boolean): string | null {
  if (dryRun) return null;
  if (store.kind === "none") return `the image store is off${store.reason ? ` (${store.reason})` : ""}`;
  const inBlob = rows.some((variants) => variants.some((v) => /^https?:\/\//.test(v.url)));
  if (inBlob && store.kind !== "blob") return `the image store is "${store.kind}"; set BLOB_STORE_ID and VERCEL_OIDC_TOKEN (vercel env pull) before adding widths`;
  return null;
}

async function readVariant(url: string): Promise<Buffer> {
  if (url.startsWith("/media/")) return readFile(join(localDir(), url.slice("/media/".length)));
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

export async function addImageWidths(
  db: Database = getDb(),
  opts: { store?: ImageStore; dryRun?: boolean; limit?: number; widths?: number[]; log?: (m: string) => void } = {},
): Promise<AddWidthsReport> {
  const log = opts.log ?? (() => {});
  const dryRun = Boolean(opts.dryRun);
  const store = opts.store ?? imageStore();
  const widths = opts.widths ?? ADD_WIDTHS;
  const report: AddWidthsReport = { rows: 0, updated: 0, files: 0, bytes: 0, skipped: 0, failed: 0, dryRun, store: store.kind };

  const rows = await db
    .select({ id: images.id, sourceUrl: images.sourceUrl, origin: images.origin, width: images.width, variants: images.variants, bytes: images.bytes })
    .from(images)
    .where(sql`${images.status} = 'ok' and ${images.origin} <> 'crest' and jsonb_array_length(${images.variants}) > 0`)
    .orderBy(asc(images.fetchedAt))
    .limit(opts.limit ?? 100_000);
  report.rows = rows.length;
  // Same store resolution and refusal as upload-local: pictures that live in Blob get their new widths in Blob,
  // through imageStore() (BLOB_STORE_ID + VERCEL_OIDC_TOKEN from .env.local), never in a local folder.
  const problem = storeProblem(rows.map((r) => r.variants ?? []), store, dryRun);
  if (problem) throw new Error(problem);
  log(`images-widths: ${rows.length} stored picture(s) to check${dryRun ? " (dry run)" : ""}, store ${store.kind}`);
  const sharp = (await import("sharp")).default;

  for (const row of rows) {
    const variants = row.variants ?? [];
    const missing = missingWidths(variants, row.width, widths);
    const source = [...variants].filter(isWebp).sort((a, b) => b.w - a.w)[0];
    const key = source ? variantKey(source.url) : null;
    if (!missing.length || !source || !key) {
      report.skipped++;
      continue;
    }
    // A row still on /media URLs is upload-local's job; writing its widths to Blob would mix hosts in one row.
    if (store.kind === "blob" && variants.some((v) => v.url.startsWith("/media/"))) {
      report.skipped++;
      continue;
    }
    if (dryRun) {
      report.updated++;
      report.files += missing.length * (variants.some(isAvif) ? 2 : 1);
      continue;
    }
    try {
      const buffer = await readVariant(source.url);
      const added: ImageVariant[] = [];
      let bytes = 0;
      for (const w of missing) {
        const resized = sharp(buffer).resize({ width: w, withoutEnlargement: true });
        const webp = await resized.clone().webp({ quality: 78, effort: 4 }).toBuffer({ resolveWithObject: true });
        added.push({ w: webp.info.width, h: webp.info.height, url: await store.put(`${key}/${webp.info.width}.webp`, webp.data, "image/webp") });
        bytes += webp.data.length;
        if (variants.some(isAvif)) {
          const avif = await resized.clone().avif({ quality: 50, effort: 4 }).toBuffer({ resolveWithObject: true });
          added.push({ w: avif.info.width, h: avif.info.height, url: await store.put(`${key}/${avif.info.width}.avif`, avif.data, "image/avif") });
          bytes += avif.data.length;
        }
      }
      const next = [...variants, ...added].sort((a, b) => a.w - b.w || Number(isWebp(a)) - Number(isWebp(b)));
      await db.update(images).set({ variants: next, bytes: (row.bytes ?? 0) + bytes }).where(eq(images.id, row.id));
      report.updated++;
      report.files += added.length;
      report.bytes += bytes;
    } catch (err) {
      report.failed++;
      log(`images-widths: ${row.sourceUrl}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  log(`images-widths: ${report.updated} picture(s) ${dryRun ? "would get" : "got"} ${report.files} file(s) (${(report.bytes / 1e6).toFixed(1)} MB), ${report.skipped} already complete, ${report.failed} failed`);
  return report;
}
