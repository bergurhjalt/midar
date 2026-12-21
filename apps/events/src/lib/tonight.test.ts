import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isStillTonight, placeHomeItems } from "./tonight";

const clock = new Date("2026-12-21T22:50:00Z");
const at = (hhmm: string, day = "2026-12-21") => new Date(`${day}T${hhmm}:00Z`);

describe("isStillTonight at 22:50", () => {
  it("drops a show that started at 19:00 with no end", () => {
    assert.equal(isStillTonight(at("19:00"), null, clock), false);
  });

  it("keeps a show that started at 19:00 when the published end is still ahead", () => {
    assert.equal(isStillTonight(at("19:00"), at("23:30"), clock), true);
  });

  it("keeps a start inside the 15 minute grace and a later start", () => {
    assert.equal(isStillTonight(at("22:40"), null, clock), true);
    assert.equal(isStillTonight(at("23:10"), null, clock), true);
  });

  it("drops a start 20 minutes ago with no end, and anything outside the evening", () => {
    assert.equal(isStillTonight(at("22:30"), null, clock), false);
    assert.equal(isStillTonight(at("16:00"), at("23:00"), clock), false);
    assert.equal(isStillTonight(at("10:00", "2026-12-22"), null, clock), false);
  });
});

describe("placeHomeItems", () => {
  const row = (id: string) => ({ id });
  const ids = (items: { id: string }[]) => items.map((item) => item.id);

  it("does not pad Í kvöld on the wide layout, and never repeats an id", () => {
    const placed = placeHomeItems({
      tonight: ["t1", "t2"].map(row),
      tomorrow: ["m1", "m2", "m3"].map(row),
      weekend: ["w1"].map(row),
      rails: [["t1", "k1", "k2", "k3"].map(row)],
    });
    assert.deepEqual(ids(placed.wide.mosaic), ["t1", "t2"]);
    assert.deepEqual(ids(placed.wide.tonight), []);
    assert.deepEqual(ids(placed.wide.tomorrow), ["m1", "m2", "m3"]);
    assert.deepEqual(ids(placed.wide.rails[0]!), ["k1", "k2", "k3"]);
    const wideIds = [...placed.wide.mosaic, ...placed.wide.tonight, ...placed.wide.tomorrow, ...placed.wide.weekend, ...placed.wide.rails.flat()].map((item) => item.id);
    assert.equal(new Set(wideIds).size, wideIds.length);
  });

  it("pads the phone tab from tomorrow and keeps those rows out of the Á morgun tab", () => {
    const placed = placeHomeItems({
      tonight: ["t1"].map(row),
      tomorrow: ["m1", "m2"].map(row),
      weekend: [],
      rails: [],
      mosaicLimit: 0,
    });
    assert.deepEqual(ids(placed.narrow.tonightExtra), ["m1", "m2"]);
    assert.deepEqual(ids(placed.narrow.tomorrow), []);
    const narrowIds = [...placed.narrow.mosaic, ...placed.narrow.tonight, ...placed.narrow.tonightExtra, ...placed.narrow.tomorrow, ...placed.narrow.weekend].map((item) => item.id);
    assert.equal(new Set(narrowIds).size, narrowIds.length);
  });
});
