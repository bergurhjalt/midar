import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { grapevineSlots, metaSlots, parseList } from "./grapevine";

const now = new Date("2026-12-22T12:00:00Z");
const iso = (d: Date | undefined) => d?.toISOString();
const row = (id: string, meta: string) =>
  `<article class="infl-events-list__row" data-event-id="${id}"><div class="infl-events-list__meta">${meta}</div><div class="infl-events-list__title"> <a href="/events/${id}">Útkall</a></div><div class="infl-events-list__location">Harpa</div></article>`;

describe("grapevine showings", () => {
  it("reads one showing per list row with the published time", () => {
    assert.deepEqual(metaSlots("Saturday, December 27 · 20:00", now).map((s) => iso(s.startsAt)), ["2026-12-27T20:00:00.000Z"]);
    assert.deepEqual(metaSlots("Saturday, December 27 · 20:00–22:00", now).map((s) => iso(s.endsAt)), ["2026-12-27T22:00:00.000Z"]);
  });

  it("rolls a January date into next year", () => {
    assert.equal(iso(metaSlots("Saturday, January 3 · 21:00", now)[0]!.startsAt), "2027-01-03T21:00:00.000Z");
  });

  it("keeps a run as all-day markers and never invents an evening time", () => {
    const slots = metaSlots("Monday, December 22 – Sunday, January 17 · 17:00–00:00", now);
    assert.ok(slots.length > 1);
    assert.ok(slots.every((s) => s.allDay === true && s.startsAt.getUTCHours() === 0));
    assert.ok(slots.every((s) => iso(s.endsAt) === "2027-01-17T00:00:00.000Z"));
  });

  it("uses only the list rows when they exist, even with a multi-day JSON-LD range", () => {
    const slots = grapevineSlots(["Saturday, December 27 · 20:00", "Sunday, December 28 · 20:00", "Saturday, January 3 · 20:00"], { startDate: "2026-12-22T20:00:00", endDate: "2027-01-17T20:00:00" }, now);
    assert.deepEqual(slots.map((s) => iso(s.startsAt)), ["2026-12-27T20:00:00.000Z", "2026-12-28T20:00:00.000Z", "2027-01-03T20:00:00.000Z"]);
  });

  it("falls back to the JSON-LD day, reading a zone-less time as Reykjavík time", () => {
    const slots = grapevineSlots([], { startDate: "2026-12-27T21:00:00", endDate: "2026-12-27T23:00:00" }, now);
    assert.deepEqual(slots.map((s) => [iso(s.startsAt), iso(s.endsAt)]), [["2026-12-27T21:00:00.000Z", "2026-12-27T23:00:00.000Z"]]);
  });

  it("treats a T00:00 JSON-LD range as untimed, not as midnight showings", () => {
    const slots = grapevineSlots([], { startDate: "2026-12-27T00:00:00", endDate: "2026-12-27T00:00:00" }, now);
    assert.equal(slots.length, 1);
    assert.equal(slots[0]!.allDay, true);
  });

  it("groups every list row of one event", () => {
    const entries = parseList(row("7", "Saturday, December 27 · 20:00") + row("7", "Sunday, December 28 · 20:00") + row("8", "Monday, December 29 · 21:00"));
    assert.equal(entries.length, 2);
    assert.deepEqual(entries.find((e) => e.id === "7")!.metas, ["Saturday, December 27 · 20:00", "Sunday, December 28 · 20:00"]);
  });
});
