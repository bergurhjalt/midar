import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { restaurantLine, restaurantSnapshot } from "./restaurants";

describe("restaurants", () => {
  it("writes a line only from stored facts", () => {
    const line = restaurantLine(
      {
        id: "node/1",
        name: "Neó",
        website: "https://www.neopizza.is",
        street: "Laugavegur",
        housenumber: "1",
        postcode: "101",
        city: "Reykjavík",
        cuisine: "fish_and_chips",
        phone: null,
        openingHours: null,
        lat: null,
        lon: null,
      },
      "is",
    );
    assert.equal(line, "Veitingastaður · Laugavegur 1, 101, Reykjavík · fiskur og franskar");
    assert.equal(restaurantLine({ ...{
      id: "node/1",
      name: "Neó",
      website: "https://www.neopizza.is",
      street: "Laugavegur",
      housenumber: "1",
      postcode: "101",
      city: "Reykjavík",
      cuisine: "fish_and_chips",
      phone: null,
      openingHours: null,
      lat: null,
      lon: null,
    } }, "en"), "Restaurant · Laugavegur 1, 101, Reykjavík · fish and chips");
    assert.equal(line.includes("kr."), false);
    assert.equal(
      restaurantLine(
        {
          id: "node/2",
          name: "101 Bistro",
          website: "https://101bistro.is",
          street: "Austurstræti",
          housenumber: "3",
          postcode: "101",
          city: "Reykjavík",
          cuisine: "mediterranean;turkish",
          phone: null,
          openingHours: null,
          lat: null,
          lon: null,
        },
        "is",
      ).includes("Miðjarðarhafs og tyrkneskur matur"),
      true,
    );
  });

  it("keeps only places with a name and a website", () => {
    assert.ok(restaurantSnapshot.places.length > 0);
    for (const place of restaurantSnapshot.places) {
      assert.ok(place.name);
      assert.match(place.website, /^https?:\/\//);
    }
  });
});
