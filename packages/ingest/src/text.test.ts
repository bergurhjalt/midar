import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clockTime, parseReykjavikIso, publishedSlots } from "./text";

const iso = (d: Date | undefined) => d?.toISOString();

describe("parseReykjavikIso", () => {
  it("reads a zone-less date-time as Reykjavík time (UTC), whatever the server zone", () => {
    assert.equal(iso(parseReykjavikIso("2026-12-21T20:00:00")), "2026-12-21T20:00:00.000Z");
    assert.equal(iso(parseReykjavikIso("2026-12-21 20:00")), "2026-12-21T20:00:00.000Z");
    assert.equal(iso(parseReykjavikIso("2026-12-21T20:00")), "2026-12-21T20:00:00.000Z");
  });

  it("keeps an explicit zone", () => {
    assert.equal(iso(parseReykjavikIso("2026-12-21T20:00:00Z")), "2026-12-21T20:00:00.000Z");
    assert.equal(iso(parseReykjavikIso("2026-12-21T21:00:00+01:00")), "2026-12-21T20:00:00.000Z");
  });

  it("reads a bare date as 00:00 and refuses anything else", () => {
    assert.equal(iso(parseReykjavikIso("2026-12-21")), "2026-12-21T00:00:00.000Z");
    assert.equal(parseReykjavikIso("21.12.2026"), undefined);
    assert.equal(parseReykjavikIso(""), undefined);
    assert.equal(parseReykjavikIso(null), undefined);
  });
});

describe("clockTime", () => {
  it("returns HH:MM only for a real clock time", () => {
    assert.equal(clockTime("9:30"), "09:30");
    assert.equal(clockTime("20:00:00"), "20:00");
    assert.equal(clockTime("00:00"), "00:00");
    assert.equal(clockTime("25:00"), undefined);
    assert.equal(clockTime(""), undefined);
    assert.equal(clockTime(undefined), undefined);
  });
});

describe("publishedSlots never invents a time", () => {
  const from = new Date("2026-12-22T12:00:00Z");

  it("one day with a time is one showing", () => {
    const slots = publishedSlots({ startDay: "2026-12-27", startTime: "20:00", endTime: "22:00" }, { from });
    assert.deepEqual(slots.map((s) => [iso(s.startsAt), iso(s.endsAt), s.allDay ?? false]), [["2026-12-27T20:00:00.000Z", "2026-12-27T22:00:00.000Z", false]]);
  });

  it("a real 00:00 start stays a timed showing", () => {
    const [slot] = publishedSlots({ startDay: "2026-12-31", startTime: "00:00" }, { from });
    assert.equal(iso(slot!.startsAt), "2026-12-31T00:00:00.000Z");
    assert.notEqual(slot!.allDay, true);
  });

  it("one day without a time is one all-day showing", () => {
    const slots = publishedSlots({ startDay: "2026-12-27" }, { from });
    assert.equal(slots.length, 1);
    assert.equal(slots[0]!.allDay, true);
  });

  it("a night past midnight is one showing ending the next day", () => {
    const slots = publishedSlots({ startDay: "2026-12-26", endDay: "2026-12-27", startTime: "22:00", endTime: "03:00" }, { from });
    assert.deepEqual(slots.map((s) => [iso(s.startsAt), iso(s.endsAt)]), [["2026-12-26T22:00:00.000Z", "2026-12-27T03:00:00.000Z"]]);
  });

  it("a run becomes all-day markers that carry the last day, never a daily 20:00", () => {
    const slots = publishedSlots({ startDay: "2026-12-10", endDay: "2027-01-17", startTime: "20:00", endTime: "22:00" }, { from });
    assert.ok(slots.length > 0);
    assert.ok(slots.every((s) => s.allDay === true));
    assert.ok(slots.every((s) => s.startsAt.getUTCHours() === 0 && s.startsAt.getUTCMinutes() === 0));
    assert.ok(slots.every((s) => iso(s.endsAt) === "2027-01-17T00:00:00.000Z"));
    // Starts from today, not from the run's first day, and stays inside 30 days.
    assert.equal(iso(slots[0]!.startsAt), "2026-12-22T00:00:00.000Z");
    assert.ok(slots.at(-1)!.startsAt.getTime() <= new Date("2027-01-21T00:00:00Z").getTime());
  });
});
