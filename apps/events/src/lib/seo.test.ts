import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { localize, switchLanguage } from "./i18n";
import { legacyRedirect } from "./legacy-redirect";
import { alternates, buildDescription, buildTitle, fitTitle, isoOffset, openGraph, trimAtWord } from "./seo";

describe("alternates", () => {
  it("points English pages at /en and keeps Icelandic as the default", () => {
    const en = alternates("/vidburdir", "en");
    assert.equal(en?.canonical, "/en/events");
    assert.equal(en?.languages?.is, "/vidburdir");
    assert.equal(en?.languages?.en, "/en/events");
    assert.equal(en?.languages?.de, "/de/events");
    assert.equal(en?.languages?.["zh-Hans"], "/zh/events");
    assert.equal(en?.languages?.["x-default"], "/vidburdir");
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

describe("titles and descriptions", () => {
  it("keeps the most important parts of a title within 60 characters with the suffix", () => {
    assert.equal(buildTitle(["Jólatónleikar", "Harpa", "21. des."]), "Jólatónleikar, Harpa, 21. des.");
    const long = buildTitle(["Sinfóníuhljómsveit Íslands leikur Beethoven", "Harpa, Eldborg", "21. des."]);
    assert.ok(`${long} · miðar`.length <= 60, long);
    assert.ok(long.startsWith("Sinfóníuhljómsveit Íslands leikur Beethoven"));
    assert.equal(buildTitle(["Harpa: tónlist", "Harpa"]), "Harpa: tónlist");
  });

  it("shortens a title over 60 characters and does not pad a short one", () => {
    const long = fitTitle(["Valur – ÍR (Reykjavíkurmót 2026 - Meistaraflokkur karla B riðill)", "Valsvöllur", "21. des."]);
    assert.ok(`${long} · miðar`.length <= 60, long);
    assert.equal(long.includes("—") || long.includes("–"), false);
    const short = fitTitle(["Harpa", "Reykjavík"]);
    assert.equal(short, "Harpa, Reykjavík");
    assert.equal(short.includes("á miðar") || short.includes("Ísland"), false);
  });

  it("builds a description from whole sentences up to 155 characters and never pads", () => {
    const d = buildDescription(["Tónlist · Mánudagur 21. desember kl. 20:00 · Harpa, Reykjavík · 4.900 kr.", "Dagsetningar, staður og hlekkur á miðasölu.", "Þessi setning kemst ekki fyrir því hún er allt of löng til að bæta við hér."]);
    assert.ok(d.length <= 155, String(d.length));
    assert.ok(d.endsWith("miðasölu."));
    assert.equal(buildDescription(["Stutt."]), "Stutt.");
  });

  it("cuts a long text at a word, without a dash or an ellipsis", () => {
    const cut = trimAtWord("orð ".repeat(80));
    assert.ok(cut.length <= 155);
    assert.doesNotMatch(cut, /…|—|–|\s$/);
  });

  it("writes JSON-LD times with +00:00 and gives every page its own og:url", () => {
    assert.equal(isoOffset(new Date("2026-12-21T20:00:00Z")), "2026-12-21T20:00:00+00:00");
    assert.equal(openGraph({ path: "/vidburdir", lang: "en" }).url, "/en/events");
    assert.equal(openGraph({ path: "/", lang: "is" }).url, "/");
    assert.match(String((openGraph({ path: "/x", lang: "is", image: "/media/a.webp" }).images as string[])[0]), /^https?:\/\//);
  });
});

describe("old /deit links", () => {
  it("answer 308 to the ideas page in both languages and are not generated any more", () => {
    assert.equal(legacyRedirect("/deit"), "/hugmyndir");
    assert.equal(legacyRedirect("/en/deit"), "/en/ideas");
    assert.equal(localize("/hugmyndir", "en"), "/en/ideas");
    assert.equal(localize("/deit", "en"), "/en/deit");
  });
});
