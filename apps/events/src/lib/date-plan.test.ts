import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildEveningPlans, dinnerBefore, parseDateQuery, walkLabel } from "./date-plan";
import { walkMinutes } from "./walk";
import type { Restaurant } from "./restaurants";

const restaurant: Restaurant = {
  id: "",
  name: "Prufa",
  website: "https://stadur.is/",
  bookingUrl: "https://stadur.is/book",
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
    assert.equal(plans[0]?.titleIs, "Pasta og bíó: Bíó Paradís");
    assert.equal(plans[0]?.steps[0]?.when, "2026-12-21T19:00:00.000Z");
    assert.equal(plans[0]?.steps[1]?.when, event.nextStart);
    assert.match(walkLabel(plans[0]?.walkMin ?? null, "is") ?? "", /ganga/);
    assert.equal(plans[0]?.steps[0]?.action?.kind, "book");
    assert.equal(plans[0]?.steps[0]?.action?.href, "https://stadur.is/book");
  });

  it("drops a plan when the restaurant has no booking page", () => {
    const phoneOnly = { ...restaurant, bookingUrl: null, website: "https://stadur.is/" };
    const plans = buildEveningPlans([phoneOnly], [event], parseDateQuery({ hvenaer: "ikvold", svaedi: "Reykjavík" }));
    assert.equal(plans.length, 0);
  });

  it("puts an evening with a real photo ahead of one without", () => {
    const pictured = { ...event, slug: "mynd-2", title: "Önnur mynd", picture: { variants: [{ url: "/x.webp", w: 480, h: 320 }], width: 480, height: 320, dominant: null, sourceUrl: null, origin: "wikimedia" as const, license: null, credit: null, creditUrl: null, fromVenue: true } };
    const plans = buildEveningPlans([restaurant, { ...restaurant, name: "Annar", website: "https://annar.is/", bookingUrl: "https://annar.is/book", lon: -21.901 }], [event, pictured], parseDateQuery({ hvenaer: "ikvold", svaedi: "Reykjavík" }));
    assert.ok(plans[0]?.picture);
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

  it("uses street distance with a detour for known pairs", () => {
    const harbour = walkMinutes(64.1484683, -21.9357603, 64.1456998, -21.9260572);
    const harpa = walkMinutes(64.1500596, -21.9353519, 64.1504326, -21.9328535);
    assert.ok(harbour >= 8 && harbour <= 12, `Geirsgata to Bíó Paradís was ${harbour}`);
    assert.ok(harpa >= 2 && harpa <= 4, `TIDES to Harpa was ${harpa}`);
    assert.equal(walkLabel(harbour, "is"), `${harbour} mín ganga`);
  });

  it("keeps the share state in the query", () => {
    const query = parseDateQuery({ hvenaer: "helgin", vibe: "matur", svaedi: "Reykjavík", skipta: "1" });
    assert.equal(query.when, "helgin");
    assert.equal(query.swap, 1);
  });
});
