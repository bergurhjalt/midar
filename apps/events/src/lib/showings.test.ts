import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { showingsLabel, timesForDay } from "./showings";
import { formatDayLabel, listingDay } from "./time";

// Iceland is UTC all year, so these instants are local clock times.
const now = new Date("2026-12-22T12:00:00Z");
const film = {
  occurrenceCount: 6,
  starts: [
    new Date("2026-12-22T17:00:00Z"),
    new Date("2026-12-22T20:00:00Z"),
    new Date("2026-12-23T01:30:00Z"), // night showing, belongs to the 22nd
    new Date("2026-12-23T18:00:00Z"),
    new Date("2026-12-23T21:00:00Z"),
    new Date("2026-12-27T20:00:00Z"),
  ],
};

describe("showings label", () => {
  it("today: counts only today's times and says í dag / today", () => {
    assert.equal(timesForDay(film, "2026-12-22").length, 3);
    assert.equal(showingsLabel(film, "is", "2026-12-22", now), "3 sýningar í dag");
    assert.equal(showingsLabel(film, "en", "2026-12-22", now), "3 showings today");
  });

  it("tomorrow: counts that day's times without í dag / today", () => {
    assert.equal(showingsLabel(film, "is", "2026-12-23", now), "2 sýningar");
    assert.equal(showingsLabel(film, "en", "2026-12-23", now), "2 showings");
  });

  it("ongoing (no day): total count without í dag / today", () => {
    assert.equal(showingsLabel(film, "is", undefined, now), "6 sýningar");
    assert.equal(showingsLabel(film, "en", undefined, now), "6 showings");
  });

  it("a single showing on the day gives no line", () => {
    assert.equal(showingsLabel(film, "is", "2026-12-27", now), null);
    assert.equal(showingsLabel({ starts: [], occurrenceCount: 1 }, "en", undefined, now), null);
  });

  it("uses the Icelandic singular after 21", () => {
    assert.equal(showingsLabel({ starts: [], occurrenceCount: 21 }, "is", undefined, now), "21 sýning");
  });

  it("after midnight, tonight's programme day is still today", () => {
    const late = new Date("2026-12-23T01:00:00Z");
    assert.equal(showingsLabel(film, "is", "2026-12-22", late), "3 sýningar í dag");
  });
});

describe("listing day (card time matches the day it is listed under)", () => {
  // Aðventuævintýri: all-day listings (the source gave dates, no time), one per day, flagged as untimed.
  const days = [new Date("2026-12-22T00:00:00Z"), new Date("2026-12-23T00:00:00Z")];
  const advent = { occurrenceCount: 2, starts: days, untimed: days.map((d) => d.getTime()) };

  it("an all-day listing keeps its own date; a real 00:00 or 01:30 showing belongs to the evening before", () => {
    assert.equal(listingDay(new Date("2026-12-23T00:00:00Z"), true), "2026-12-23");
    assert.equal(listingDay(new Date("2026-12-23T00:00:00Z")), "2026-12-22");
    assert.equal(listingDay(new Date("2026-12-23T01:30:00Z")), "2026-12-22");
    assert.deepEqual(timesForDay(advent, "2026-12-22").map((d) => d.toISOString()), ["2026-12-22T00:00:00.000Z"]);
    assert.deepEqual(timesForDay(advent, "2026-12-23").map((d) => d.toISOString()), ["2026-12-23T00:00:00.000Z"]);
    const midnightGig = { occurrenceCount: 1, starts: [new Date("2026-12-23T00:00:00Z")] };
    assert.deepEqual(timesForDay(midnightGig, "2026-12-22").length, 1);
  });

  it("the card under today says today, the one under tomorrow says tomorrow", () => {
    const today = timesForDay(advent, "2026-12-22")[0]!;
    const tomorrow = timesForDay(advent, "2026-12-23")[0]!;
    assert.equal(formatDayLabel(today, now, "is", true), "Í dag");
    assert.equal(formatDayLabel(tomorrow, now, "is", true), "Á morgun");
  });
});
