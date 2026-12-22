import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CLOCK_RE, isCalendarDay, submittedTimes } from "./submit-time";

describe("submitted event times", () => {
  it("accepts only real calendar days", () => {
    assert.equal(isCalendarDay("2026-12-21"), true);
    assert.equal(isCalendarDay("2026-02-30"), false);
    assert.equal(isCalendarDay("2026-99-99"), false);
    assert.equal(isCalendarDay("21.12.2026"), false);
  });

  it("accepts only 00:00 to 23:59", () => {
    assert.ok(CLOCK_RE.test("00:00"));
    assert.ok(CLOCK_RE.test("23:59"));
    assert.ok(!CLOCK_RE.test("24:00"));
    assert.ok(!CLOCK_RE.test("99:99"));
    assert.ok(!CLOCK_RE.test("9:00"));
  });

  it("moves an end before the start to the next morning", () => {
    const r = submittedTimes("2026-12-21", "22:00", "02:00");
    assert.equal(r?.startsAt.toISOString(), "2026-12-21T22:00:00.000Z");
    assert.equal(r?.endsAt?.toISOString(), "2026-12-22T02:00:00.000Z");
  });

  it("treats an end equal to the start as no end and refuses bad input", () => {
    assert.equal(submittedTimes("2026-12-21", "20:00", "20:00")?.endsAt, null);
    assert.equal(submittedTimes("2026-02-30", "20:00"), null);
    assert.equal(submittedTimes("2026-12-21", "25:00"), null);
    assert.equal(submittedTimes("2026-12-21", "20:00", "99:00"), null);
  });
});
