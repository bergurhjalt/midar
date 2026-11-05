import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Where resized images are kept. Vercel Blob when BLOB_READ_WRITE_TOKEN is set (production);
 * otherwise a folder served as static files by the Next app (`apps/events/public/media`, gitignored),
 * so development and the local production build render stored images without a cloud account.
 * MEDIA_DIR overrides the folder; MEDIA_DISABLED=1 turns the pipeline off (CI, dry runs).
 */
export type ImageStore = {
  readonly kind: "blob" | "local" | "none";
  put(path: string, body: Buffer, contentType: string): Promise<string>;
};

function localDir(): string {
  if (process.env.MEDIA_DIR) return process.env.MEDIA_DIR;
  return join(dirname(fileURLToPath(import.meta.url)), "../../../../apps/events/public/media");
}

let cached: ImageStore | undefined;

export function imageStore(): ImageStore {
  if (cached) return cached;
  if (process.env.MEDIA_DISABLED === "1") {
    cached = { kind: "none", put: async () => { throw new Error("image store disabled"); } };
  } else if (process.env.BLOB_READ_WRITE_TOKEN) {
    cached = {
      kind: "blob",
      async put(path, body, contentType) {
        const { put } = await import("@vercel/blob");
        const r = await put(path, body, { access: "public", contentType, addRandomSuffix: false, cacheControlMaxAge: 31_536_000 });
        return r.url;
      },
    };
  } else if (process.env.VERCEL) {
    // Read-only filesystem and no Blob token: nothing can be stored. Cards fall back to designed posters.
    cached = { kind: "none", put: async () => { throw new Error("BLOB_READ_WRITE_TOKEN is not set"); } };
  } else {
    const dir = localDir();
    cached = {
      kind: "local",
      async put(path, body) {
        const file = join(dir, path);
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, body);
        return `/media/${path.replace(/\\/g, "/")}`;
      },
    };
  }
  return cached;
}
