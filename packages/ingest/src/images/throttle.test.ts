import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { IMAGE_MAX_CONCURRENT_PER_HOST, IMAGE_MIN_GAP_MS } from "./throttle";

describe("image throttle limits", () => {
  it("caps concurrency at 2 per host and the gap at 500 ms", () => {
    assert.equal(IMAGE_MAX_CONCURRENT_PER_HOST, 2);
    assert.equal(IMAGE_MIN_GAP_MS, 500);
  });
});
