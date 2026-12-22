import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { summaryLine } from "./run-summary";

describe("summaryLine", () => {
  it("names each failed source with its reason on one line", () => {
    const line = summaryLine(21, [{ source: "graenihatturinn.is", error: "graenihatturinn.is listed no shows\n(markup changed?)" }], ["hsi.is"]);
    assert.equal(line, "ingest all: 20 of 21 source(s) ok; failed: graenihatturinn.is (graenihatturinn.is listed no shows (markup changed?)); disabled: hsi.is");
    assert.ok(!line.includes("\n"));
  });

  it("says so when nothing failed and leaves out an empty disabled list", () => {
    assert.equal(summaryLine(3, []), "ingest all: 3 of 3 source(s) ok; none failed");
  });

  it("cuts a long reason short", () => {
    const line = summaryLine(2, [{ source: "tix.is", error: "x".repeat(300) }]);
    assert.ok(line.length < 160);
    assert.ok(line.endsWith("…)"));
  });
});
