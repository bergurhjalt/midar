import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { textInk } from "./ink";
import { splitLeagues } from "./leagues";

const league = (key: string, upcoming: number) => ({ key, name: key, upcoming });

describe("splitLeagues", () => {
  const comps = [league("a", 1), league("b", 9), league("c", 5), league("d", 5), league("e", 0), league("f", 3), league("g", 2), league("h", 7)];
  it("shows the six busiest first and the rest behind the button", () => {
    const { top, rest } = splitLeagues(comps, undefined);
    assert.deepEqual(top.map((l) => l.key), ["b", "h", "c", "d", "f", "g"]);
    assert.deepEqual(rest.map((l) => l.key), ["a", "e"]);
  });
  it("keeps the selected league visible", () => {
    const { top, rest } = splitLeagues(comps, "e");
    assert.equal(top.length, 6);
    assert.ok(top.some((l) => l.key === "e"));
    assert.ok(!rest.some((l) => l.key === "e"));
  });
});

describe("textInk", () => {
  it("swaps Uppistand yellow for its text shade only", () => {
    assert.equal(textInk("var(--cat-uppistand)"), "var(--cat-uppistand-text)");
    assert.equal(textInk("var(--cat-tonlist)"), "var(--cat-tonlist)");
  });
});
