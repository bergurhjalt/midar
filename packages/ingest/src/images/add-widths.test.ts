import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { missingWidths, storeProblem, variantKey } from "./add-widths";

const v = (url: string, w: number) => ({ url, w, h: Math.round(w * 1.5) });

describe("variantKey", () => {
  it("reads the storage key from a /media path and a Blob URL", () => {
    assert.equal(variantKey("/media/ab/cd/960.webp"), "ab/cd");
    assert.equal(variantKey("https://x.public.blob.vercel-storage.com/ab/cd/480.avif"), "ab/cd");
    assert.equal(variantKey("/restaurant-photos/x.webp"), null);
  });
});

describe("missingWidths", () => {
  it("adds only the widths below the largest file and the original, and skips ones stored", () => {
    assert.deepEqual(missingWidths([v("/media/k/480.webp", 480), v("/media/k/960.webp", 960)], 1200), [320, 640]);
    assert.deepEqual(missingWidths([v("/media/k/320.webp", 320), v("/media/k/480.webp", 480), v("/media/k/960.webp", 960)], 1200), [640]);
    assert.deepEqual(missingWidths([v("/media/k/480.webp", 480)], 500), [320]);
    assert.deepEqual(missingWidths([v("/media/k/480.avif", 480)], 2000), []);
  });
});

describe("storeProblem", () => {
  const blobRow = [v("https://x.public.blob.vercel-storage.com/k/960.webp", 960)];
  const localRow = [v("/media/k/960.webp", 960)];
  it("needs the Blob store for pictures already in Blob, as upload-local does", () => {
    assert.match(storeProblem([blobRow], { kind: "local" }, false) ?? "", /BLOB_STORE_ID and VERCEL_OIDC_TOKEN/);
    assert.match(storeProblem([blobRow], { kind: "none", reason: "no Blob credentials" }, false) ?? "", /no Blob credentials/);
    assert.equal(storeProblem([blobRow], { kind: "blob" }, false), null);
  });
  it("lets a local copy write locally, and a dry run always run", () => {
    assert.equal(storeProblem([localRow], { kind: "local" }, false), null);
    assert.equal(storeProblem([blobRow], { kind: "none" }, true), null);
  });
});
