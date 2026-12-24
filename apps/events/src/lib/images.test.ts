import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { filePicture, isLandscape, markSharedPictures, pictureCredit, pictureFrom, type Picture } from "./images";

const pic = (url: string, extra: Partial<Picture> = {}): Picture => ({ variants: [{ url, w: 960, h: 540 }], width: 960, height: 540, dominant: null, sourceUrl: url, origin: "event", license: null, credit: null, creditUrl: null, ...extra });

describe("pictureCredit", () => {
  it("prefers the named source, then the licence line", () => {
    assert.equal(pictureCredit(pic("/a.webp", { credit: "Harpa" })), "Harpa");
    assert.equal(pictureCredit(null), null);
    assert.ok(pictureCredit(pic("/a.webp", { license: "CC BY-SA 4.0" })));
    // A URL stored as the credit becomes the source name or host, never the raw URL.
    assert.equal(pictureCredit(pic("/a.webp", { credit: "https://images.markus.live/x/poster.jpg?width=700" })), "Sambíóin");
    assert.equal(pictureCredit(pic("/a.webp", { credit: "https://www.example.is/myndir/a.jpg" })), "example.is");
  });
});

describe("isLandscape", () => {
  it("is true only when wider than tall", () => {
    assert.equal(isLandscape({ width: 1600, height: 900 }), true);
    assert.equal(isLandscape({ width: 600, height: 900 }), false);
    assert.equal(isLandscape({ width: null, height: null } as never), false);
  });
});

describe("markSharedPictures", () => {
  it("marks a picture on two different works as the venue's, not on repeats of one work", () => {
    const items = [
      { title: "Tónleikar A", picture: pic("https://x/hall.webp") },
      { title: "Uppistand B", picture: pic("https://x/hall.webp") },
      { title: "Sýning C", picture: pic("https://x/c.webp") },
      { title: "Sýning C", picture: pic("https://x/c.webp") },
    ];
    const out = markSharedPictures(items);
    assert.deepEqual(out.map((i) => Boolean(i.picture?.fromVenue)), [true, true, false, false]);
  });
});

describe("pictureFrom", () => {
  it("shows a source poster under 600 px and still hides a small venue photo", () => {
    const poster = pictureFrom({ variants: [{ url: "/media/poster/368.webp", w: 368, h: 430 }], width: 368, height: 430, origin: "source", sourceUrl: "https://www.graenihatturinn.is/poster.webp" });
    assert.equal(poster?.width, 368);
    const wide = pictureFrom({ variants: [{ url: "/media/wide/1600.webp", w: 1600, h: 500 }], width: 1600, height: 500, origin: "source", sourceUrl: "https://cdn.tixly.com/Event_1.jpg" });
    assert.equal(wide?.width, 1600);
    const venue = pictureFrom({ variants: [{ url: "/media/venue/368.webp", w: 368, h: 430 }], width: 368, height: 430, origin: "venue", sourceUrl: "https://example.is/venue.jpg" });
    assert.equal(venue, null);
  });
});

describe("filePicture", () => {
  it("adds the 480 px copy for a shipped restaurant photo", () => {
    const p = filePicture("/restaurant-photos/dineout-x.webp", "X / dineout.is");
    assert.deepEqual(p?.variants.map((v) => v.url), ["/restaurant-photos/480/dineout-x.webp", "/restaurant-photos/dineout-x.webp"]);
    assert.equal(filePicture("/media/a/960.webp", "x")?.variants.length, 1);
  });
});
