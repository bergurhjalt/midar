import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { switchLanguage } from "./i18n";
import { alternates } from "./seo";

describe("alternates", () => {
  it("points English pages at /en and keeps Icelandic as the default", () => {
    const en = alternates("/vidburdir", "en");
    assert.equal(en?.canonical, "/en/events");
    assert.deepEqual(en?.languages, { is: "/vidburdir", en: "/en/events", "x-default": "/vidburdir" });
  });

  it("serves the date page at /en/date", () => {
    const en = alternates("/hugmyndir", "en");
    assert.equal(en?.canonical, "/en/ideas");
  });

  it("returns the Icelandic ideas path from the English ideas URL", () => {
    assert.equal(switchLanguage("/en/ideas", "is"), "/hugmyndir");
    assert.equal(switchLanguage("/hugmyndir", "en"), "/en/ideas");
    assert.equal(switchLanguage("/en/food-and-drink", "is"), "/matur-og-drykkur");
    assert.equal(switchLanguage("/matur-og-drykkur", "en"), "/en/food-and-drink");
  });
});
