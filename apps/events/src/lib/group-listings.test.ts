import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { groupListings, listingKey, normalizeTitle } from "./group-listings";
import type { EventSummary } from "@/server/data/events";

function event(partial: Partial<EventSummary> & Pick<EventSummary, "id" | "title" | "slug">): EventSummary {
  return {
    titleEn: null,
    kind: "film",
    picture: null,
    isFree: false,
    venueName: "Sambíóin Kringlunni",
    venueSlug: null,
    venueCity: "Reykjavík",
    lat: null,
    lng: null,
    nextStart: new Date("2026-12-21T17:20:00.000Z"),
    starts: [new Date("2026-12-21T17:20:00.000Z")],
    occurrenceCount: 1,
    priceMin: null,
    priceMax: null,
    allSoldOut: false,
    onSaleAt: null,
    latestOnSaleAt: null,
    isNew: false,
    categorySlug: "kvikmyndir",
    score: 0,
    importance: 0,
    ageMin: null,
    rangeStart: null,
    rangeEnd: null,
    recurrence: null,
    filmId: null,
    ageRating: null,
    dubbed: false,
    match: null,
    ...partial,
  };
}

describe("grouped listings", () => {
  it("keeps one card per normalized title and date", () => {
    const grouped = groupListings([
      event({ id: "1", slug: "dune-kringlan", title: "Dune: Part Three", venueName: "Sambíóin Kringlunni", starts: [new Date("2026-12-21T17:20:00.000Z")] }),
      event({ id: "2", slug: "dune-egilsholl", title: "Dune: Part Three", venueName: "Sambíóin Egilshöll", starts: [new Date("2026-12-21T19:40:00.000Z")], nextStart: new Date("2026-12-21T19:40:00.000Z") }),
      event({ id: "3", slug: "other", title: "Paradís", venueName: "Bíó Paradís" }),
    ]);
    assert.equal(grouped.length, 2);
    const keys = grouped.map((item) => listingKey(item));
    assert.equal(new Set(keys).size, keys.length);
    assert.equal(grouped[0]?.occurrenceCount, 2);
    assert.match(grouped[0]?.venueName ?? "", /Kringlunni/);
    assert.match(grouped[0]?.venueName ?? "", /Egilshöll/);
    assert.equal(normalizeTitle("Dune: Part Three"), normalizeTitle("Dune Part Three"));
  });
});
