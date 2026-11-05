import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getDb, images, type Database, type ImageVariant } from "@midar/db";
import { eq, sql } from "drizzle-orm";
import { imageStore, localDir, type ImageStore } from "./store";

/**
 * Moves pictures that an earlier run wrote to the local folder (`/media/<key>/<w>.webp`) into the
 * configured store and rewrites their URLs in `images.variants`. Needed once after a production pass
 * ran without Blob credentials: the rows are `ok`, so the pipeline never fetches them again, but the
 * files only exist on the machine that ran it. Idempotent: rows whose URLs are already absolute are
 * skipped, and a row whose files are gone is deleted (references are set null by the schema) so the
 * next `images` run downloads it again.
 */

export type UploadReport = { rows: number; uploaded: number; variants: number; missing: number; bytes: number; dryRun: boolean; store: ImageStore["kind"] };

export async function uploadLocalMedia(
  db: Database = getDb(),
  opts: { store?: ImageStore; dryRun?: boolean; limit?: number; log?: (m: string) => void } = {},
): Promise<UploadReport> {
  const log = opts.log ?? (() => {});
  const dryRun = Boolean(opts.dryRun);
  const store = opts.store ?? imageStore();
  if (!dryRun && store.kind !== "blob") {
    throw new Error(`the image store is "${store.kind}"${store.reason ? ` (${store.reason})` : ""}; set BLOB_STORE_ID and VERCEL_OIDC_TOKEN (vercel env pull) before uploading`);
  }
  const dir = localDir();
  const report: UploadReport = { rows: 0, uploaded: 0, variants: 0, missing: 0, bytes: 0, dryRun, store: store.kind };

  const rows = await db
    .select({ id: images.id, sourceUrl: images.sourceUrl, variants: images.variants })
    .from(images)
    .where(sql`${images.status} = 'ok' and exists (select 1 from jsonb_array_elements(${images.variants}) v where v->>'url' like '/media/%')`)
    .orderBy(images.fetchedAt)
    .limit(opts.limit ?? 100_000);
  report.rows = rows.length;
  log(`upload-local: ${rows.length} image(s) with local URLs${dryRun ? " (dry run)" : ""}`);

  for (const row of rows) {
    const next: ImageVariant[] = [];
    let missing = false;
    for (const v of row.variants) {
      if (!v.url.startsWith("/media/")) {
        next.push(v);
        continue;
      }
      const path = v.url.slice("/media/".length);
      let body: Buffer;
      try {
        body = await readFile(join(dir, path));
      } catch {
        missing = true;
        break;
      }
      report.bytes += body.length;
      if (dryRun) {
        next.push(v);
        continue;
      }
      const url = await store.put(path, body, "image/webp");
      next.push({ ...v, url });
      report.variants++;
    }
    if (missing) {
      report.missing++;
      log(`upload-local: files missing for ${row.sourceUrl}, dropping the row so it is fetched again`);
      if (!dryRun) await db.delete(images).where(eq(images.id, row.id));
      continue;
    }
    if (!dryRun) await db.update(images).set({ variants: next }).where(eq(images.id, row.id));
    report.uploaded++;
  }
  log(`upload-local: ${report.uploaded} image(s) ${dryRun ? "ready to upload" : "uploaded"} (${report.variants} files, ${(report.bytes / 1e6).toFixed(1)} MB), ${report.missing} without files`);
  return report;
}

/** Rows that still point at the local folder, for a quick check after the upload. */
export async function localMediaCount(db: Database = getDb()): Promise<number> {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(images)
    .where(sql`${images.status} = 'ok' and exists (select 1 from jsonb_array_elements(${images.variants}) v where v->>'url' like '/media/%')`);
  return r?.n ?? 0;
}
