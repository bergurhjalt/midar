import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cuisineLabel, locationCount, restaurantLine, restaurantSnapshot, separateBookingLocations } from "./restaurants";
import { placeName } from "./place-name";

describe("restaurants", () => {
  it("gives every place a non-empty, unique id (list keys)", () => {
    const ids = restaurantSnapshot.places.map((place) => place.id);
    assert.ok(ids.every(Boolean), "empty id");
    assert.equal(new Set(ids).size, ids.length, "duplicate id");
  });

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
    assert.equal(line, "Veitingastaður · Laugavegur 1, 101 Reykjavík · Fiskur og franskar");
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
    } }, "en"), "Restaurant · Laugavegur 1, 101 Reykjavík · Fish and chips");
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

  it("writes every known postcode as Street N, PPP Town", () => {
    let known = 0;
    for (const place of restaurantSnapshot.places) {
      if (!place.postcode || !/^\d{3}$/.test(place.postcode) || !place.street || !place.city) continue;
      if (locationCount(place.street) || locationCount(place.city)) continue;
      assert.equal(Number(place.postcode) >= 101 && Number(place.postcode) <= 902, true);
      known += 1;
      const line = restaurantLine(place, "is");
      const where = line.split(" · ")[1] ?? "";
      const town = placeName(place.city);
      assert.match(where, new RegExp(`, ${place.postcode} ${town}$`));
    }
    assert.ok(known > 100);
    const ambrosial = restaurantSnapshot.places.find((place) => place.bookingUrl === "https://www.dineout.is/ambrosialkatrinartun");
    const brikk = restaurantSnapshot.places.find((place) => place.bookingUrl === "https://noona.is/brikk");
    assert.ok(ambrosial);
    assert.ok(brikk);
    assert.match(restaurantLine(ambrosial!, "is"), /Katrínartún 4, 105 Reykjavík/);
    assert.match(restaurantLine(brikk!, "is"), /Norðurbakki 1, 220 Hafnarfjörður/);
    assert.equal(restaurantLine(brikk!, "is").startsWith("Bakarí"), true);
  });

  it("says a location count once, in the reader's language", () => {
    const guys = restaurantSnapshot.places.find((place) => place.name === "2Guys");
    assert.ok(guys);
    assert.equal((restaurantLine(guys!, "is").match(/staðsetningar/g) ?? []).length, 1);
    assert.match(restaurantLine(guys!, "is"), /2 staðsetningar/);
    assert.equal(restaurantLine(guys!, "is").includes("101"), false);
    assert.match(restaurantLine(guys!, "en"), /2 locations/);
    assert.equal(restaurantLine(guys!, "en").includes("staðsetningar"), false);
    assert.deepEqual(separateBookingLocations(guys!), []);
    assert.deepEqual(
      separateBookingLocations({
        bookingLocations: [
          { label: "Miðborg", href: "https://www.dineout.is/a" },
          { label: "Miðborg aftur", href: "https://www.dineout.is/a" },
          { label: "Hlíðar", href: "https://www.dineout.is/b" },
        ],
      }),
      [
        { label: "Miðborg", href: "https://www.dineout.is/a" },
        { label: "Hlíðar", href: "https://www.dineout.is/b" },
      ],
    );
  });

  it("lists only places in Iceland", () => {
    assert.equal(restaurantSnapshot.places.some((place) => /københavn|frederiksberg/i.test(`${place.city ?? ""}`)), false);
    assert.ok(restaurantSnapshot.places.some((place) => place.name === "2Guys"));
  });
});

describe("cuisine labels", () => {
  it("translates and capitalises in both languages", () => {
    assert.equal(cuisineLabel("burger", "is"), "Borgari");
    assert.equal(cuisineLabel("burger", "en"), "Burger");
    assert.equal(cuisineLabel("pizza", "is"), "Pítsa");
    assert.equal(cuisineLabel("italian;turkish", "is"), "Ítalskur og tyrkneskur matur");
    assert.equal(cuisineLabel("fish_and_chips", "en"), "Fish and chips");
    assert.equal(cuisineLabel("italian", "de"), "Italienische Küche");
    assert.equal(cuisineLabel("japanese", "de"), "Japanische Küche");
    assert.equal(cuisineLabel("japanese", "fr"), "Cuisine japonaise");
    assert.equal(cuisineLabel("japanese", "es"), "Cocina japonesa");
    assert.equal(cuisineLabel("japanese", "pl"), "Kuchnia japońska");
    assert.equal(cuisineLabel("italian;turkish", "de"), "Italienische und türkische Küche");
    assert.equal(cuisineLabel("regional;mexican", "fr"), "Cuisine régionale et cuisine mexicaine");
  });
});
