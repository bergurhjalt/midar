import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { filmSlug, legacyRedirect } from "./legacy-redirect";

describe("legacy redirects", () => {
  it("sends the old idea paths to the ideas page in one hop", () => {
    assert.equal(legacyRedirect("/en/hugmyndir"), "/en/ideas");
    assert.equal(legacyRedirect("/en/hugmyndir/"), "/en/ideas");
    assert.equal(legacyRedirect("/en/deit"), "/en/ideas");
    assert.equal(legacyRedirect("/en/date"), "/en/ideas");
    assert.equal(legacyRedirect("/en/plan"), "/en/ideas");
    assert.equal(legacyRedirect("/ideas"), "/hugmyndir");
    assert.equal(legacyRedirect("/deit"), "/hugmyndir");
    assert.equal(legacyRedirect("/skipuleggja"), "/hugmyndir");
  });

  it("turns a film key with a space into its slug", () => {
    assert.equal(legacyRedirect("/en/cinema/avengers%20doomsday"), "/en/cinema/avengers-doomsday");
    assert.equal(legacyRedirect("/bio/avengers%20doomsday"), "/bio/avengers-doomsday");
    assert.equal(legacyRedirect("/bio/Avengers%3A%20Doomsday"), "/bio/avengers-doomsday");
    assert.equal(legacyRedirect("/en/bio/avengers%20doomsday"), "/en/cinema/avengers-doomsday");
    assert.equal(legacyRedirect("/bio/galdrar%C3%ADki%C3%B0-hexe"), null, "Icelandic letters stay");
    assert.equal(legacyRedirect("/bio/%E0%A4%A"), null, "a broken escape is left to the page");
  });

  it("sends old category URLs to the current page in one hop", () => {
    assert.equal(legacyRedirect("/flokkar/bio"), "/bio");
    assert.equal(legacyRedirect("/flokkar/tonlist"), "/tonlist");
    assert.equal(legacyRedirect("/en/categories/music"), "/en/music");
    assert.equal(legacyRedirect("/en/categories/tonlist"), "/en/music");
    assert.equal(legacyRedirect("/en/flokkar/tonlist"), "/en/music");
    assert.equal(legacyRedirect("/en/music"), null);
  });

  it("maps an old English slug and leaves current paths alone", () => {
    assert.equal(legacyRedirect("/en/tonlist"), "/en/music");
    assert.equal(legacyRedirect("/en/matur-og-drykkur/kol"), "/en/food-and-drink/kol");
    assert.equal(legacyRedirect("/en/ideas"), null);
    assert.equal(legacyRedirect("/en/cinema/avengers-doomsday"), null);
    assert.equal(legacyRedirect("/hugmyndir"), null);
    assert.equal(legacyRedirect("/bio"), null);
    assert.equal(legacyRedirect("/"), null);
    assert.equal(legacyRedirect("/en"), null);
  });

  it("builds slugs the film page can find", () => {
    assert.equal(filmSlug("Avengers: Doomsday"), "avengers-doomsday");
    assert.equal(filmSlug("Galdraríkið Hexe"), "galdraríkið-hexe");
  });
});
