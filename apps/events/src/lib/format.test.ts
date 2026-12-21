import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatPrice } from "./format";
import { formatDateHeading, formatRange } from "./time";

describe("formatPrice", () => {
  it("hides a zero from-price and keeps the stated positive price", () => {
    assert.equal(formatPrice(0, 6900, false, "is"), "6.900 kr.");
  });

  it("hides a missing or zero price", () => {
    assert.equal(formatPrice(0, 0, true, "is"), null);
    assert.equal(formatPrice(null, null, false, "is"), null);
  });

  it("shows a real range", () => {
    assert.equal(formatPrice(4900, 7900, false, "is"), "Frá 4.900 kr.");
  });
});

describe("formatRange", () => {
  it("includes the year when the run ends in another year", () => {
    const line = formatRange({ rangeStart: "2026-11-01", rangeEnd: "2027-12-12", kind: "exhibition" }, new Date("2026-12-21T12:00:00Z"), "is");
    assert.match(line, /2027/);
    assert.equal(line.includes("—"), false);
  });
});

describe("formatDateHeading", () => {
  it("writes 21. des. and 21 Dec", () => {
    const day = new Date("2026-12-21T12:00:00Z");
    assert.equal(formatDateHeading(day, "is"), "21. des.");
    assert.equal(formatDateHeading(day, "en"), "21 Dec");
  });
});
