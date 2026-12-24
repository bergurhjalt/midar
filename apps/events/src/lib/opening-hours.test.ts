import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatOpeningHours, sittingFits } from "./opening-hours";

describe("opening hours", () => {
  it("localises a daily OSM range", () => {
    assert.equal(formatOpeningHours("Mo-Su 11:00-23:00", "is"), "Alla daga 11:00 til 23:00");
    assert.equal(formatOpeningHours("Mo-Su 11:00-23:00", "en"), "Daily 11:00 to 23:00");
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

  it("does not invent a closing time for an open-ended OSM hour", () => {
    assert.equal(formatOpeningHours("17:00+", "is"), "Alla daga Opnar 17:00, lokun ÓSTAÐFEST");
    assert.equal(formatOpeningHours("17:00+", "en"), "Daily Opens 17:00, closing UNCONFIRMED");
    assert.equal(sittingFits("17:00+", new Date("2026-12-21T18:00:00.000Z"), 90), null);
    assert.equal(sittingFits("17:00+", new Date("2026-12-21T16:00:00.000Z"), 90), false);
  });
});
