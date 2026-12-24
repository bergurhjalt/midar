import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  exhibitionClosesSoon,
  isFilmLastWeek,
  isFinalShowing,
  lastChanceWindow,
  selectLastChance,
  sourceStatesAlmostSoldOut,
  titleSaysLastShowing,
  type LastChanceCandidate,
} from "./last-chance";

const now = new Date("2026-12-24T12:00:00Z");
const window = lastChanceWindow(now);

describe("exhibition window", () => {
  it("includes day 7 and excludes day 8 and the past", () => {
    assert.equal(window.today, "2026-12-24");
    assert.equal(window.lastDay, "2026-12-31");
    assert.equal(exhibitionClosesSoon({ kind: "exhibition", rangeEnd: "2026-12-24", window }), true);
    assert.equal(exhibitionClosesSoon({ kind: "exhibition", rangeEnd: "2026-12-31", window }), true);
    assert.equal(exhibitionClosesSoon({ kind: "exhibition", rangeEnd: "2027-01-01", window }), false);
    assert.equal(exhibitionClosesSoon({ kind: "exhibition", rangeEnd: "2026-12-23", window }), false);
    assert.equal(exhibitionClosesSoon({ kind: "programme", rangeEnd: "2026-12-30", window }), true);
    assert.equal(exhibitionClosesSoon({ kind: "exhibition", rangeEnd: null, window }), false);
    assert.equal(exhibitionClosesSoon({ kind: "event", rangeEnd: "2026-12-26", window }), false);
  });
});

describe("final showing", () => {
  const base = {
    kind: "event",
    cancelled: false,
    upcomingCount: 3,
    lastUpcomingDay: "2026-12-28",
    laterThanWindow: false,
    title: "Kæra Jelena",
    window,
  };

  it("requires no later occurrence beyond 7 days", () => {
    assert.equal(isFinalShowing(base), true);
    assert.equal(isFinalShowing({ ...base, laterThanWindow: true, lastUpcomingDay: "2027-01-10" }), false);
    assert.equal(isFinalShowing({ ...base, upcomingCount: 1 }), false);
    assert.equal(isFinalShowing({ ...base, cancelled: true }), false);
    assert.equal(isFinalShowing({ ...base, kind: "film" }), false);
    assert.equal(isFinalShowing({ ...base, lastUpcomingDay: "2027-01-02" }), false);
  });

  it("detects last-showing words in the source title", () => {
    assert.equal(titleSaysLastShowing("Lokasýning: Kæra Jelena"), true);
    assert.equal(titleSaysLastShowing("Síðasta sýning í kvöld"), true);
    assert.equal(titleSaysLastShowing("Final showing of Hamlet"), true);
    assert.equal(titleSaysLastShowing("Last show tonight"), true);
    assert.equal(titleSaysLastShowing("Jólatónleikar"), false);
    assert.equal(isFinalShowing({ ...base, upcomingCount: 1, title: "Lokasýning Hamlet" }), true);
    assert.equal(isFinalShowing({ ...base, upcomingCount: 1, title: "Lokasýning Hamlet", laterThanWindow: true }), false);
  });
});

describe("almost sold out", () => {
  it("only accepts an explicit source statement", () => {
    assert.equal(sourceStatesAlmostSoldOut("Fáir miðar eftir"), true);
    assert.equal(sourceStatesAlmostSoldOut("ÖRFÁIR MIÐAR EFTIR"), true);
    assert.equal(sourceStatesAlmostSoldOut("Almost sold out"), true);
    assert.equal(sourceStatesAlmostSoldOut("Uppselt"), false);
    assert.equal(sourceStatesAlmostSoldOut("sold_out"), false);
    assert.equal(sourceStatesAlmostSoldOut(null), false);
  });
});

describe("film last week", () => {
  it("requires the cinema horizon to reach 7 days past the last showing", () => {
    assert.equal(isFilmLastWeek({ latestShowingDay: "2026-12-26", cinemaHorizonDay: "2027-01-02", window }), true);
    assert.equal(isFilmLastWeek({ latestShowingDay: "2026-12-26", cinemaHorizonDay: "2027-01-01", window }), false);
    assert.equal(isFilmLastWeek({ latestShowingDay: "2026-12-26", cinemaHorizonDay: null, window }), false);
    assert.equal(isFilmLastWeek({ latestShowingDay: "2027-01-04", cinemaHorizonDay: "2027-01-20", window }), false);
  });
});

describe("no duplicates", () => {
  it("keeps one card per event or film, ordered by end day then importance", () => {
    const rows: LastChanceCandidate[] = [
      { key: "event:a", type: "syningar", reason: "closes", endDay: "2026-12-28", importance: 10, soldOut: false },
      { key: "event:a", type: "svid", reason: "final", endDay: "2026-12-27", importance: 4, soldOut: false },
      { key: "film:b", type: "bio", reason: "film", endDay: "2026-12-26", importance: 20, soldOut: false },
      { key: "event:c", type: "svid", reason: "final", endDay: "2026-12-26", importance: 50, soldOut: true },
      { key: "event:d", type: "svid", reason: "final", endDay: "2026-12-26", importance: 5, soldOut: false },
    ];
    const picked = selectLastChance(rows);
    assert.deepEqual(
      picked.map((row) => row.key),
      ["film:b", "event:d", "event:a"],
    );
    assert.equal(picked.find((row) => row.key === "event:a")?.endDay, "2026-12-27");
  });
});
