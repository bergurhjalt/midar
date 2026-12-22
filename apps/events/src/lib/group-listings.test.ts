import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { groupListings, groupWorks, languageCut, listingKey, isStage, longRunningKeys, mergeCuts, normalizeTitle, workKey } from "./group-listings";
import type { EventSummary } from "@/server/data/events";
import { placeHomeItems } from "./tonight";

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
    allDay: false,
    starts: [new Date("2026-12-21T17:20:00.000Z")],
    untimed: [],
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

describe("language cuts", () => {
  it("reads the cut from the forms the cinemas use", () => {
    assert.deepEqual(languageCut("Galdraríkið Hexe (íslenskt tal)"), { base: "Galdraríkið Hexe", cut: "is" });
    assert.deepEqual(languageCut("Galdraríkið Hexe ÍSL. TAL"), { base: "Galdraríkið Hexe", cut: "is" });
    assert.deepEqual(languageCut("Galdraríkið Hexe - Ísl tal"), { base: "Galdraríkið Hexe", cut: "is" });
    assert.deepEqual(languageCut("Galdraríkið Hexe (með íslensku tali)"), { base: "Galdraríkið Hexe", cut: "is" });
    assert.deepEqual(languageCut("Galdraríkið Hexe (enskt tal)"), { base: "Galdraríkið Hexe", cut: "en" });
    assert.deepEqual(languageCut("Zootropolis 2 ENS TAL"), { base: "Zootropolis 2", cut: "en" });
    assert.deepEqual(languageCut("ÍSL.TAL - Coyote vs. Acme"), { base: "Coyote vs. Acme", cut: "is" });
    assert.deepEqual(languageCut("The Cat in the Hat (enskt tal)"), { base: "The Cat in the Hat", cut: "en" });
  });

  it("leaves titles without a cut alone", () => {
    assert.deepEqual(languageCut("Avengers: Doomsday"), { base: "Avengers: Doomsday", cut: null });
    assert.deepEqual(languageCut("Tal"), { base: "Tal", cut: null });
    assert.deepEqual(languageCut("Íslenskt tal"), { base: "Íslenskt tal", cut: null });
    assert.equal(workKey("Galdraríkið Hexe ÍSL. TAL"), workKey("Galdraríkið Hexe (íslenskt tal)"));
    assert.equal(workKey("Galdraríkið Hexe"), workKey("GALDRARÍKIÐ HEXE ísl. tal"));
  });

  it("labels an unmarked listing as the original language only when it is merged with a cut", () => {
    assert.deepEqual(mergeCuts({ cuts: ["is"], kind: "film" }, { cuts: [], kind: "film" }), ["is", "orig"]);
    assert.deepEqual(mergeCuts({ cuts: [], kind: "film" }, { cuts: [], kind: "film" }), []);
    assert.deepEqual(mergeCuts({ cuts: [], kind: "event" }, { cuts: [], kind: "event" }), []);
    const grouped = groupWorks([event({ id: "1", slug: "a", title: "Galdraríkið Hexe ÍSL. TAL" }), event({ id: "2", slug: "b", title: "Galdraríkið Hexe" })]);
    assert.equal(grouped.length, 1);
    assert.deepEqual(grouped[0]?.cuts, ["is", "orig"]);
  });

  it("makes one card with both cuts", () => {
    const grouped = groupWorks([
      event({ id: "1", slug: "hexe-is", title: "Galdraríkið Hexe ÍSL. TAL", venueName: "Smárabíó" }),
      event({ id: "2", slug: "hexe-tal", title: "Galdraríkið Hexe (íslenskt tal)", venueName: "Sambíóin Kringlunni" }),
      event({ id: "3", slug: "hexe-en", title: "Galdraríkið Hexe (enskt tal)", venueName: "Laugarásbíó", nextStart: new Date("2026-12-23T17:00:00.000Z"), starts: [new Date("2026-12-23T17:00:00.000Z")] }),
    ]);
    assert.equal(grouped.length, 1);
    assert.equal(grouped[0]?.title, "Galdraríkið Hexe");
    assert.deepEqual([...(grouped[0]?.cuts ?? [])].sort(), ["en", "is"]);
    assert.deepEqual(grouped[0]?.venueNames, ["Smárabíó", "Sambíóin Kringlunni", "Laugarásbíó"]);
  });
});

describe("one slot per page", () => {
  it("keeps the mosaic's copy and leaves it out of the rails, across sources", () => {
    const mosaic = [event({ id: "a", slug: "a", title: "Jóladraumar" })];
    const kids = [event({ id: "b", slug: "b", title: "Jóladraumar" }), event({ id: "c", slug: "c", title: "Snædrottningin" })];
    const stage = [event({ id: "d", slug: "d", title: "JÓLADRAUMAR" }), event({ id: "e", slug: "e", title: "Snædrottningin" }), event({ id: "f", slug: "f", title: "Uppistand" })];
    const placed = placeHomeItems({ tonight: [], tomorrow: [], weekend: [], mosaic, rails: [kids, stage], keyOf: (e) => workKey(e.title) });
    for (const layout of [placed.wide, placed.narrow]) {
      assert.deepEqual(layout.mosaic.map((e) => e.id), ["a"]);
      assert.deepEqual(layout.rails[0]?.map((e) => e.id), ["c"]);
      assert.deepEqual(layout.rails[1]?.map((e) => e.id), ["f"]);
    }
  });

  it("still dedupes by id when no key is given", () => {
    const placed = placeHomeItems({ tonight: [event({ id: "x", slug: "x", title: "A" })], tomorrow: [event({ id: "x", slug: "x", title: "A" }), event({ id: "y", slug: "y", title: "A" })], weekend: [], rails: [] });
    assert.deepEqual(placed.wide.tomorrow.map((e) => e.id), ["y"]);
  });

  it("does not repeat one work on two days of a rail", () => {
    const rail = groupWorks([
      event({ id: "1", slug: "x", title: "Jóladraumar", nextStart: new Date("2026-12-22T19:00:00.000Z"), starts: [new Date("2026-12-22T19:00:00.000Z")] }),
      event({ id: "1", slug: "x", title: "Jóladraumar", nextStart: new Date("2026-12-27T19:00:00.000Z"), starts: [new Date("2026-12-27T19:00:00.000Z")] }),
    ]);
    assert.equal(rail.length, 1);
    assert.equal(rail[0]?.nextStart.toISOString(), "2026-12-22T19:00:00.000Z");
  });
});

describe("long-running listings", () => {
  const item = (title: string, windowDays = 1, range: [string, string] | null = null) => ({ title, windowDays, rangeStart: range?.[0] ?? null, rangeEnd: range?.[1] ?? null });

  it("moves a work on four or more days of the window", () => {
    const keys = longRunningKeys([
      { day: "2026-12-22", items: [item("Tíbrá", 5), item("Jólatónleikar", 1)] },
      { day: "2026-12-23", items: [item("VÍSUR SVANTES,", 1)] },
      { day: "2026-12-24", items: [item("Vísur Svantes", 1)] },
      { day: "2026-12-27", items: [item("vísur svantes", 1)] },
      { day: "2026-12-28", items: [item("Vísur Svantes", 1)] },
    ]);
    assert.ok(keys.has(workKey("Tíbrá")));
    assert.ok(keys.has(workKey("Vísur Svantes")), "four days counted across spellings");
    assert.ok(!keys.has(workKey("Jólatónleikar")));
  });

  it("moves a published run of two weeks even when it is shown once", () => {
    const keys = longRunningKeys([{ day: "2026-12-22", items: [item("Útkall", 1, ["2026-12-01", "2027-01-31"])] }]);
    assert.ok(keys.has(workKey("Útkall")));
  });

  it("keeps a three-night run in the day list", () => {
    const keys = longRunningKeys([
      { day: "2026-12-22", items: [item("Baggalútur", 3)] },
      { day: "2026-12-23", items: [item("Baggalútur", 3)] },
      { day: "2026-12-24", items: [item("Baggalútur", 3)] },
    ]);
    assert.equal(keys.size, 0);
  });
});


describe("theatre and comedy rail", () => {
  it("keeps theatre and comedy, never a concert, and keeps a musical", () => {
    assert.equal(isStage({ title: "Jóladraumar", categorySlug: "leikhus", categorySlugs: ["leikhus", "fjolskyldan"] }), true);
    assert.equal(isStage({ title: "Uppistand með Ara", categorySlug: "uppistand", categorySlugs: ["uppistand"] }), true);
    assert.equal(isStage({ title: "Útkall", categorySlug: "tonlist", categorySlugs: ["tonlist", "leikhus"] }), false);
    assert.equal(isStage({ title: "Elly Vilhjálms, stórtónleikar", categorySlug: "leikhus", categorySlugs: ["leikhus", "tonlist"] }), false);
    assert.equal(isStage({ title: "Moulin Rouge! Söngleikurinn", categorySlug: "tonlist", categorySlugs: ["tonlist", "leikhus"] }), true);
    assert.equal(isStage({ title: "Jólatónleikar", categorySlug: "tonlist", categorySlugs: ["tonlist"] }), false);
    assert.equal(isStage({ title: "Leikur á safni", categorySlug: "fjolskyldan", categorySlugs: ["fjolskyldan", "leikhus"] }), false);
  });
});
