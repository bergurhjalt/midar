import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildEveningPlans, parseDateQuery } from "./date-plan";
import type { Restaurant } from "./restaurants";

const restaurant: Restaurant = {
  id: "",
  name: "Prufa",
  website: "https://stadur.is/",
  street: null,
  housenumber: null,
  postcode: "101",
  city: "Reykjavík",
  cuisine: null,
  phone: "555 0100",
  openingHours: null,
  lat: 64.14,
  lon: -21.9,
};

const event = {
  slug: "tonleikar",
  title: "Tónleikar",
  categorySlug: "tonlist",
  venueCity: "Reykjavík",
  lat: 64.141,
  lng: -21.901,
  nextStart: "2026-12-21T20:00:00.000Z",
  ticketUrl: "https://tix.example/tonleikar",
  priceMin: null,
  priceMax: null,
  picture: null,
};

describe("date plans", () => {
  it("pairs a restaurant with a nearby event and does not invent a restaurant time", () => {
    const plans = buildEveningPlans([restaurant], [event], parseDateQuery({ hvenaer: "ikvold", vibe: "romantiskt", svaedi: "Reykjavík" }));
    assert.equal(plans.length, 1);
    assert.equal(plans[0]?.steps[0]?.kind, "restaurant");
    assert.equal(plans[0]?.steps[0]?.when, null);
    assert.equal(plans[0]?.steps[1]?.title, "Tónleikar");
    assert.equal(plans[0]?.steps[0]?.action?.kind, "call");
  });

  it("drops a plan when the only event is too far away", () => {
    const far = { ...event, lat: 65.7, lng: -18.1, venueCity: "Akureyri" };
    const plans = buildEveningPlans([restaurant], [far], parseDateQuery({ vibe: "romantiskt" }));
    assert.equal(plans.length, 0);
  });

  it("defaults the area to Reykjavík and prefers a booking link", () => {
    assert.equal(parseDateQuery({}).area, "Reykjavík");
    const bookable = { ...restaurant, name: "Bokun", website: "https://stadur.is/book", phone: null, lon: -21.9005 };
    const plans = buildEveningPlans([restaurant, bookable], [event], parseDateQuery({ svaedi: "Reykjavík" }));
    assert.equal(plans[0]?.steps.find((step) => step.kind === "restaurant")?.action?.kind, "book");
  });

  it("keeps the share state in the query", () => {
    const query = parseDateQuery({ hvenaer: "helgin", vibe: "matur", svaedi: "Reykjavík", skipta: "1" });
    assert.equal(query.when, "helgin");
    assert.equal(query.swap, 1);
  });
});
