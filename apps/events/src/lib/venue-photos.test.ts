import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, it } from "node:test";
import { committedPhoto, committedPhotoIds } from "./venue-photos";

describe("committed venue photos", () => {
  it("ships every manifest photo as local files with author, licence and source", () => {
    for (const id of committedPhotoIds()) {
      assert.equal(existsSync(new URL(`../../public/venue-photos/${id}-320.webp`, import.meta.url)), true, id);
      assert.equal(existsSync(new URL(`../../public/venue-photos/${id}-640.webp`, import.meta.url)), true, id);
      assert.equal(existsSync(new URL(`../../public/venue-photos/${id}-480.webp`, import.meta.url)), true, id);
      assert.equal(existsSync(new URL(`../../public/venue-photos/${id}-960.webp`, import.meta.url)), true, id);
    }
    const harpa = committedPhoto("Harpa");
    assert.ok(harpa);
    assert.match(harpa.credit ?? "", /Ivan Sabljak/);
    assert.match(harpa.license ?? "", /CC BY-SA 3.0/);
    assert.match(harpa.creditUrl ?? "", /^https:\/\//);
    assert.deepEqual(harpa.variants.map((v) => v.w), [320, 480, 640, 960]);
    assert.equal(harpa.variants[0]?.url, "/venue-photos/harpa-320.webp");
    assert.equal(committedPhoto("Sambíóin Kringlunni"), null);
    assert.equal(committedPhoto("Smárabíó"), null);
    assert.equal(committedPhoto("Græni hatturinn"), null);
  });
});
