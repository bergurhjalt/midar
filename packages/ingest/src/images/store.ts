import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Where resized images are kept.
 *
 * Vercel Blob in production. The SDK authenticates itself from the environment: on Vercel with the
 * project's OIDC token (`VERCEL_OIDC_TOKEN`, injected into every function and build) plus the store
 * id the Blob integration sets (`BLOB_STORE_ID`); on a laptop running a production pass with the
 * same two variables pulled by `vercel env pull`; or with a classic `BLOB_READ_WRITE_TOKEN` where
 * one exists. We only decide *whether* Blob is configured and hand over to `put()`.
 *
 * Otherwise a folder served as static files by the Next app (`apps/events/public/media`, gitignored),
 * so development and the local production build render stored images without a cloud account.
 * MEDIA_DIR overrides the folder; MEDIA_DISABLED=1 turns the pipeline off (CI, dry runs).
 */
export type ImageStore = {
  readonly kind: "blob" | "local" | "none";
  /** Why the store is "none", for logs. */
  readonly reason?: string;
  put(path: string, body: Buffer, contentType: string): Promise<string>;
};

export function localDir(): string {
  if (process.env.MEDIA_DIR) return process.env.MEDIA_DIR;
  return join(dirname(fileURLToPath(import.meta.url)), "../../../../apps/events/public/media");
}

/** True when the Blob SDK will find credentials in the environment. */
export function blobConfigured(): { ok: true; auth: "oidc" | "token" } | { ok: false; reason: string } {
  if (process.env.BLOB_READ_WRITE_TOKEN) return { ok: true, auth: "token" };
  const storeId = process.env.BLOB_STORE_ID?.trim();
  const oidc = process.env.VERCEL_OIDC_TOKEN?.trim();
  // On Vercel the token may arrive through the request context rather than the environment; the store id is enough to try.
  if (storeId && (oidc || process.env.VERCEL)) return { ok: true, auth: "oidc" };
  if (storeId) return { ok: false, reason: "BLOB_STORE_ID is set but VERCEL_OIDC_TOKEN is missing (run `vercel env pull` again; the token lasts 12 hours)" };
  if (oidc) return { ok: false, reason: "VERCEL_OIDC_TOKEN is set but BLOB_STORE_ID is missing (connect the Blob store to the project and pull the environment again)" };
  return { ok: false, reason: "no Blob credentials (BLOB_STORE_ID with VERCEL_OIDC_TOKEN, or BLOB_READ_WRITE_TOKEN)" };
}

/** True when DATABASE_URL points somewhere other than this machine. */
function remoteDatabase(): boolean {
  try {
    const host = new URL(process.env.DATABASE_URL ?? "").hostname;
    return Boolean(host) && host !== "localhost" && host !== "127.0.0.1" && host !== "::1";
  } catch {
    return false;
  }
}

let cached: ImageStore | undefined;

export function imageStore(): ImageStore {
  if (cached) return cached;
  const blob = blobConfigured();
  if (process.env.MEDIA_DISABLED === "1") {
    cached = { kind: "none", reason: "MEDIA_DISABLED=1", put: async () => { throw new Error("image store disabled"); } };
  } else if (blob.ok) {
    cached = {
      kind: "blob",
      async put(path, body, contentType) {
        const { put } = await import("@vercel/blob");
        // No token passed: the SDK picks OIDC (VERCEL_OIDC_TOKEN + BLOB_STORE_ID) or BLOB_READ_WRITE_TOKEN from the environment.
        const r = await put(path, body, { access: "public", contentType, addRandomSuffix: false, cacheControlMaxAge: 31_536_000 });
        return r.url;
      },
    };
  } else if (process.env.VERCEL) {
    // Read-only filesystem and no Blob credentials: nothing can be stored. Cards fall back to designed posters.
    cached = { kind: "none", reason: blob.reason, put: async () => { throw new Error(blob.reason); } };
  } else if (remoteDatabase() && !process.env.MEDIA_DIR) {
    // A production pass without Blob credentials would write files only this machine can serve and URLs
    // production cannot resolve. Refuse; `upload-local` exists for rows that already went that way.
    const reason = `database is remote and ${blob.reason}; not writing pictures to the local folder (set MEDIA_DIR to force it)`;
    cached = { kind: "none", reason, put: async () => { throw new Error(reason); } };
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
