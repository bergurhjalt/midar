import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatOpeningHours, openingHoursParts, sittingFits } from "./opening-hours";

describe("opening hours", () => {
  it("localises a daily OSM range", () => {
    assert.equal(formatOpeningHours("Mo-Su 11:00-23:00", "is"), "Alla daga 11:00 til 23:00");
    assert.equal(formatOpeningHours("Mo-Su 11:00-23:00", "en"), "Daily 11:00 to 23:00");
  });

  it("lists each day span on its own line, with a capital", () => {
    assert.deepEqual(openingHoursParts("Mo-Th 18:00-22:30; Fr-Sa 18:00-23:35; Su 18:00-22:30", "is"), [
      "Mánudaga til fimmtudaga 18:00 til 22:30",
      "Föstudaga til laugardaga 18:00 til 23:35",
      "Sunnudaga 18:00 til 22:30",
    ]);
  });

  it("does not echo raw day codes when the string cannot be read", () => {
    assert.equal(formatOpeningHours("by appointment", "is"), null);
  });

  it("checks a dinner sitting against stated hours", () => {
    const dinner = new Date("2026-12-21T18:30:00.000Z");
    assert.equal(sittingFits("Mo-Su 11:00-23:00", dinner), true);
    assert.equal(sittingFits("Mo-Su 11:00-19:00", dinner), false);
    assert.equal(sittingFits(null, dinner), null);
  });
});
