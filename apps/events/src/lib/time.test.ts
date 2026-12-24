import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatRange, formatWhen, listingDay, rangeFor, startTimeUnconfirmed, timeTbc } from "./time";

const at = (s: string) => new Date(s);
const iso = (d: Date | undefined) => d?.toISOString();

describe("rangeFor keeps the 04:00 listing day", () => {
  it("í dag at noon runs until 04:00 the next morning, not 24 to 28 hours ahead", () => {
    const r = rangeFor("idag", at("2026-12-22T12:00:00Z"));
    assert.equal(iso(r.from), "2026-12-22T12:00:00.000Z");
    assert.equal(iso(r.to), "2026-12-23T04:00:00.000Z");
  });

  it("í dag at 00:30 is still the evening that began yesterday", () => {
    const r = rangeFor("idag", at("2026-12-23T00:30:00Z"));
    assert.equal(iso(r.to), "2026-12-23T04:00:00.000Z");
    assert.equal(iso(r.allDay?.from), "2026-12-22T00:00:00.000Z");
  });

  it("í kvöld starts at 17:00 before evening and at now during it, and ends at 04:00", () => {
    const afternoon = rangeFor("ikvold", at("2026-12-22T12:00:00Z"));
    assert.equal(iso(afternoon.from), "2026-12-22T17:00:00.000Z");
    assert.equal(iso(afternoon.to), "2026-12-23T04:00:00.000Z");
    const late = rangeFor("ikvold", at("2026-12-23T00:30:00Z"));
    assert.equal(iso(late.from), "2026-12-23T00:30:00.000Z");
    assert.equal(iso(late.to), "2026-12-23T04:00:00.000Z");
    const edge = rangeFor("ikvold", at("2026-12-23T03:59:00Z"));
    assert.equal(iso(edge.to), "2026-12-23T04:00:00.000Z");
  });

  it("á morgun at 00:30 is the coming day, 04:00 to 04:00", () => {
    const r = rangeFor("amorgun", at("2026-12-23T00:30:00Z"));
    assert.equal(iso(r.from), "2026-12-23T04:00:00.000Z");
    assert.equal(iso(r.to), "2026-12-24T04:00:00.000Z");
    assert.equal(iso(r.allDay?.from), "2026-12-23T00:00:00.000Z");
  });

  it("á morgun at noon ends at 04:00 two days ahead", () => {
    const r = rangeFor("amorgun", at("2026-12-22T12:00:00Z"));
    assert.equal(iso(r.from), "2026-12-23T04:00:00.000Z");
    assert.equal(iso(r.to), "2026-12-24T04:00:00.000Z");
  });
});

describe("formatWhen by listing day", () => {
  it("at 00:30 a 01:00 showing is tonight, and a 20:00 showing that evening is tomorrow", () => {
    const now = at("2026-12-23T00:30:00Z");
    assert.equal(formatWhen(at("2026-12-23T01:00:00Z"), now, "is"), "Í kvöld kl. 01:00");
    assert.equal(formatWhen(at("2026-12-23T20:00:00Z"), now, "is"), "Á morgun kl. 20:00");
  });

  it("at 03:59 the night is still tonight; at 04:00 a new day begins", () => {
    assert.equal(formatWhen(at("2026-12-23T03:30:00Z"), at("2026-12-23T03:59:00Z"), "is"), "Í kvöld kl. 03:30");
    assert.equal(formatWhen(at("2026-12-23T20:00:00Z"), at("2026-12-23T03:59:00Z"), "is"), "Á morgun kl. 20:00");
    assert.equal(formatWhen(at("2026-12-23T20:00:00Z"), at("2026-12-23T04:00:00Z"), "is"), "Í kvöld kl. 20:00");
  });

  it("a real 00:00 showing shows 00:00; an all-day listing shows no time", () => {
    const now = at("2026-12-22T12:00:00Z");
    assert.equal(formatWhen(at("2026-12-23T00:00:00Z"), now, "is"), "Í kvöld kl. 00:00");
    assert.equal(formatWhen(at("2026-12-22T00:00:00Z"), now, "is", true), "Í dag · Tími ÓSTAÐFEST");
    assert.equal(formatWhen(at("2026-12-23T00:00:00Z"), now, "en", true), "Tomorrow · Time TBC");
  });

  it("Jóladagskrá Seyðisfjarðar 2026 keeps a midnight placeholder off the clock", () => {
    const start = at("2026-12-25T00:00:00Z");
    const end = at("2026-12-25T16:00:00Z");
    assert.equal(startTimeUnconfirmed(start, false, end), true);
    assert.equal(startTimeUnconfirmed(start, true, null), true);
    assert.equal(startTimeUnconfirmed(at("2026-12-31T00:00:00Z"), false, at("2026-12-31T02:00:00Z")), false);
    assert.equal(formatWhen(start, at("2026-12-24T18:00:00Z"), "is", true), "Á morgun · Tími ÓSTAÐFEST");
    assert.equal(timeTbc("en"), "Time TBC");
  });

  it("an all-day listing keeps its own date; a timed night showing moves to the evening before", () => {
    assert.equal(listingDay(at("2026-12-23T00:00:00Z"), true), "2026-12-23");
    assert.equal(listingDay(at("2026-12-23T00:00:00Z")), "2026-12-22");
  });
});

describe("formatRange for runs", () => {
  const now = at("2026-12-22T12:00:00Z");
  it("writes a weekly programme in English, including the weekday", () => {
    assert.equal(formatRange({ rangeStart: null, rangeEnd: null, recurrence: "Vikulega, þri. kl. 13:00", kind: "programme" }, now, "en"), "Weekly, Tue at 13:00");
    assert.equal(formatRange({ rangeStart: null, rangeEnd: null, recurrence: "Vikulega, þri. kl. 13:00", kind: "programme" }, now, "is"), "Vikulega, þri. kl. 13:00");
  });

  it("says until when a run lasts and never that it is open today", () => {
    assert.equal(formatRange({ rangeStart: "2026-12-01", rangeEnd: "2027-01-17", kind: "exhibition" }, now, "is"), "Stendur yfir til 17. jan.");
    assert.equal(formatRange({ rangeStart: "2026-12-01", rangeEnd: "2026-12-30", kind: "exhibition" }, now, "is"), "Stendur yfir til 30. des.");
    assert.equal(formatRange({ rangeStart: "2026-12-01", rangeEnd: "2026-12-30", kind: "exhibition" }, now, "en"), "Runs until 30 Dec");
    assert.equal(formatRange({ rangeStart: "2026-12-01", rangeEnd: "2027-01-17", kind: "exhibition" }, now, "en"), "Runs until 17 Jan");
    assert.equal(formatRange({ rangeStart: "2026-12-01", rangeEnd: "2027-12-12", kind: "exhibition" }, now, "is"), "Stendur yfir til 12. des. 2027");
    assert.equal(formatRange({ rangeStart: "2026-12-01", rangeEnd: "2027-12-31", kind: "exhibition" }, now, "zh"), "持续至 2027年12月31日");
    assert.equal(formatRange({ rangeStart: "2026-12-01", rangeEnd: "2027-12-31", kind: "exhibition" }, now, "ja"), "2027年12月31日 まで開催");
    assert.equal(formatRange({ rangeStart: "2026-12-01", rangeEnd: null, kind: "exhibition" }, now, "is"), "Stendur yfir");
    assert.equal(formatRange({ rangeStart: "2026-12-01", rangeEnd: null, kind: "exhibition" }, now, "en"), "On now");
  });
});
