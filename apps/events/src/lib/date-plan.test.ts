import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildEveningPlans, dinnerBefore, parseDateQuery, walkLabel } from "./date-plan";
import type { Restaurant } from "./restaurants";

const restaurant: Restaurant = {
  id: "",
  name: "Prufa",
  website: "https://stadur.is/",
  street: null,
  housenumber: null,
  postcode: "101",
  city: "Reykjavík",
  cuisine: "italian",
  phone: "555 0100",
  openingHours: "Mo-Su 11:00-23:00",
  lat: 64.14,
  lon: -21.9,
};

const event = {
  slug: "mynd",
  title: "Kvikmynd",
  categorySlug: "kvikmyndir",
  venueName: "Bíó Paradís",
  venueCity: "Reykjavík",
  lat: 64.141,
  lng: -21.901,
  nextStart: "2026-12-21T20:30:00.000Z",
  ticketUrl: "https://tix.example/mynd",
  priceMin: null,
  priceMax: null,
  picture: null,
};

describe("date plans", () => {
  it("writes a descriptive title, a dinner time before the film, and a walk", () => {
    const plans = buildEveningPlans([restaurant], [event], parseDateQuery({ hvenaer: "ikvold", svaedi: "Reykjavík" }));
    assert.equal(plans.length, 1);
    assert.equal(plans[0]?.titleIs, "Pasta og bíó í miðbænum");
    assert.equal(plans[0]?.steps[0]?.when, "2026-12-21T19:00:00.000Z");
    assert.equal(plans[0]?.steps[1]?.when, event.nextStart);
    assert.match(walkLabel(plans[0]?.walkKm ?? null, "is") ?? "", /ganga/);
    assert.equal(plans[0]?.steps[0]?.action?.kind, "call");
  });

  it("drops a plan when the only event is too far away", () => {
    const far = { ...event, lat: 65.7, lng: -18.1, venueCity: "Akureyri" };
    const plans = buildEveningPlans([restaurant], [far], parseDateQuery({ vibe: "romantiskt" }));
    assert.equal(plans.length, 0);
  });

  it("defaults the area to Reykjavík and prefers a booking link", () => {
    assert.equal(parseDateQuery({}).area, "Reykjavík");
    const bookable = { ...restaurant, name: "Bokun", website: "https://stadur.is/", bookingUrl: "https://stadur.is/book", phone: null, lon: -21.9005 };
    const plans = buildEveningPlans([restaurant, bookable], [event], parseDateQuery({ svaedi: "Reykjavík" }));
    assert.equal(plans[0]?.steps.find((step) => step.kind === "restaurant")?.action?.kind, "book");
  });

  it("keeps dinner inside stated opening hours", () => {
    const dinner = dinnerBefore(new Date("2026-12-21T20:30:00.000Z"), "Mo-Su 17:00-19:30");
    assert.ok(dinner);
    assert.ok(dinner!.getUTCHours() < 19);
  });

  it("keeps the share state in the query", () => {
    const query = parseDateQuery({ hvenaer: "helgin", vibe: "matur", svaedi: "Reykjavík", skipta: "1" });
    assert.equal(query.when, "helgin");
    assert.equal(query.swap, 1);
  });
});
