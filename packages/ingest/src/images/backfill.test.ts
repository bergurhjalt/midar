import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { IMAGE_CRON_BATCH, IMAGE_WEEKLY_MS, emptyBackfillState, invocationsFor, parseBackfillState, weeklyRefreshDue } from "./backfill";
import { IMAGE_MAX_CONCURRENT_PER_HOST, IMAGE_MIN_GAP_MS } from "./throttle";

describe("image cron backfill", () => {
  it("tries 20 events per invocation and keeps the polite host limits", () => {
    assert.equal(IMAGE_CRON_BATCH, 20);
    assert.equal(IMAGE_MAX_CONCURRENT_PER_HOST, 2);
    assert.equal(IMAGE_MIN_GAP_MS, 500);
  });

  it("counts the invocations needed to finish a queue", () => {
    assert.equal(invocationsFor(0), 0);
    assert.equal(invocationsFor(20), 1);
    assert.equal(invocationsFor(21), 2);
    assert.equal(invocationsFor(246), 13);
  });

  it("waits a week after the backfill before trying hosts again", () => {
    const finished = "2026-12-24T00:00:00.000Z";
    const start = Date.parse(finished);
    assert.equal(weeklyRefreshDue(null, start), true);
    assert.equal(weeklyRefreshDue(finished, start + IMAGE_WEEKLY_MS - 1), false);
    assert.equal(weeklyRefreshDue(finished, start + IMAGE_WEEKLY_MS), true);
  });

  it("reads a stored progress row and ignores a broken one", () => {
    const state = parseBackfillState(JSON.stringify({ ...emptyBackfillState(), remaining: 40, checked: 20 }));
    assert.equal(state.remaining, 40);
    assert.equal(state.checked, 20);
    assert.equal(parseBackfillState("not json").phase, "backfill");
  });
});
