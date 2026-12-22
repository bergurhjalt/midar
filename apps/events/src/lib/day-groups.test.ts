import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PAGE_SIZE, sliceDayGroups } from "./day-groups";

const group = (day: string, n: number) => ({ day, items: Array.from({ length: n }, (_, i) => `${day}-${i}`) });

describe("sliceDayGroups", () => {
  it("cuts across days at the limit and says there is more", () => {
    const r = sliceDayGroups([group("a", 10), group("b", 10), group("c", 10)], PAGE_SIZE);
    assert.equal(r.shown, 24);
    assert.equal(r.more, true);
    assert.deepEqual(r.groups.map((g) => g.items.length), [10, 10, 4]);
  });
  it("shows everything when it fits", () => {
    const r = sliceDayGroups([group("a", 5), group("b", 3)], 24);
    assert.equal(r.shown, 8);
    assert.equal(r.more, false);
    assert.equal(r.groups.length, 2);
  });
  it("marks more when the limit lands exactly on a day boundary with days left", () => {
    const r = sliceDayGroups([group("a", 24), group("b", 1)], 24);
    assert.equal(r.shown, 24);
    assert.equal(r.more, true);
    assert.equal(r.groups.length, 1);
  });
});
