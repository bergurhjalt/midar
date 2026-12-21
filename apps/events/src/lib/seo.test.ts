import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { alternates } from "./seo";

describe("alternates", () => {
  it("points English pages at /en and keeps Icelandic as the default", () => {
    const en = alternates("/vidburdir", "en");
    assert.equal(en?.canonical, "/en/vidburdir");
    assert.deepEqual(en?.languages, { is: "/vidburdir", en: "/en/vidburdir", "x-default": "/vidburdir" });
  });

  it("serves the date page at /en/date", () => {
    const en = alternates("/hugmyndir", "en");
    assert.equal(en?.canonical, "/en/ideas");
  });
});
