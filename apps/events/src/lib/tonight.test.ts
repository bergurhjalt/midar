import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fillTonight, isStillTonight } from "./tonight";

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

describe("fillTonight", () => {
  const row = (id: string) => ({ id });

  it("tops up a short evening with tomorrow", () => {
    const filled = fillTonight([row("a"), row("b")], [row("c"), row("d"), row("e"), row("f")]);
    assert.deepEqual(filled.tonight.map((item) => item.id), ["a", "b"]);
    assert.deepEqual(filled.tomorrow.map((item) => item.id), ["c", "d", "e"]);
    assert.equal(filled.empty, false);
  });

  it("is empty at 22:50 when nothing remains, so tomorrow can follow the message", () => {
    const filled = fillTonight([], [row("m1"), row("m2")]);
    assert.equal(filled.empty, true);
    assert.deepEqual(filled.tomorrow.map((item) => item.id), ["m1", "m2"]);
  });
});
