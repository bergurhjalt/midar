import assert from "node:assert/strict";
import { describe, it } from "node:test";
import manifest from "../data/image-manifest.json";
import { sourceCredit } from "./images";
import { committedImage, committedRestaurant } from "./image-manifest";

describe("committedImage", () => {
  it("resolves a shipped file from a slug, a source URL and a film key", () => {
    const slug = Object.keys(manifest.slug)[0];
    const source = Object.keys(manifest.source).find((key) => key.startsWith("http"));
    const film = Object.keys(manifest.film)[0];
    assert.ok(slug && source && film);
    for (const picture of [committedImage({ slug }), committedImage({ sourceUrl: source }), committedImage({ filmKey: film })]) {
      assert.ok(picture);
      assert.ok(picture.variants[0]?.url.startsWith("/media/"));
      assert.equal(picture.fromVenue, false);
    }
    assert.equal(committedImage({ slug: "no-such-event" }), null);
  });

  it("resolves a restaurant photo by its booking id", () => {
    const id = Object.keys(manifest.restaurant)[0];
    assert.ok(id);
    assert.ok(committedRestaurant(id)?.startsWith("/restaurant-photos/"));
    assert.equal(committedRestaurant("dineout:no-such-place"), null);
    assert.equal(sourceCredit("images.markus.live"), "Sambíóin");
    assert.equal(sourceCredit("https://cdn.tixly.com/x/poster.jpg"), "Tix");
    assert.equal(sourceCredit("https://example.public.blob.vercel-storage.com/a/480.webp"), null);
  });
});
