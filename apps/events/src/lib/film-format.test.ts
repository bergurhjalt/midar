import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { borrowVariantPosters, formatVariant } from "./film-format";

describe("film format variants", () => {
  it("splits the format off the end of the title", () => {
    assert.deepEqual(formatVariant("Avengers: Doomsday - Infinity Vision"), { base: "Avengers: Doomsday", format: "Infinity Vision" });
    assert.deepEqual(formatVariant("Dune: Part Three (IMAX)"), { base: "Dune: Part Three", format: "IMAX" });
    assert.deepEqual(formatVariant("Avatar: Fire and Ash 3D"), { base: "Avatar: Fire and Ash", format: "3D" });
    assert.deepEqual(formatVariant("Zootopia 2 – 4DX"), { base: "Zootopia 2", format: "4DX" });
  });

  it("leaves titles without a format alone", () => {
    assert.deepEqual(formatVariant("Avengers: Doomsday"), { base: "Avengers: Doomsday", format: null });
    assert.deepEqual(formatVariant("3D"), { base: "3D", format: null });
    assert.deepEqual(formatVariant("Vipurinn"), { base: "Vipurinn", format: null });
  });

  it("a variant without a picture borrows the film's poster and stays its own card", () => {
    const films = borrowVariantPosters([
      { title: "Avengers: Doomsday", poster: "poster.webp" },
      { title: "Avengers: Doomsday - Infinity Vision", poster: null },
      { title: "Óþekkt mynd - IMAX", poster: null },
    ]);
    assert.equal(films.length, 3);
    assert.deepEqual(films[1], { title: "Avengers: Doomsday - Infinity Vision", poster: "poster.webp", format: "Infinity Vision" });
    assert.equal(films[2]!.poster, null);
    assert.equal(films[0]!.format, null);
  });
});
