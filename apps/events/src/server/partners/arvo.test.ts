import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { arvoConciergeEnabled, arvoStatus, holdArvoTable, requestArvoBooking, searchArvo } from "./arvo";

describe("arvo partner", () => {
  it("defaults to staging when the base URL is unset outside production", () => {
    const status = arvoStatus({});
    assert.equal(status.reason, "ready");
    assert.equal(status.base, "https://arvo-staging.fly.dev");
  });

  it("stays off in production until the base URL and key are set", () => {
    assert.equal(arvoStatus({ VERCEL_ENV: "production" }).reason, "missing-env");
    assert.equal(arvoStatus({ VERCEL_ENV: "production", ARVO_API_BASE: "https://partner.example" }).reason, "missing-env");
  });

  it("accepts whatever base URL production sets", () => {
    const status = arvoStatus({ VERCEL_ENV: "production", ARVO_API_BASE: "https://partner.example", ARVO_API_KEY: "test-key" });
    assert.equal(status.reason, "ready");
    assert.equal(status.base, "https://partner.example");
  });

  it("does not search when production is unconfigured", async () => {
    assert.deepEqual(await searchArvo({}, { VERCEL_ENV: "production" }), []);
  });

  it("shows ARVO sections only when the concierge flag is on", () => {
    assert.equal(arvoConciergeEnabled({}), false);
    assert.equal(arvoConciergeEnabled({ ARVO_CONCIERGE: "1" }), true);
    assert.equal(arvoConciergeEnabled({ ARVO_CONCIERGE: "1", VERCEL_ENV: "production" }), false);
    assert.equal(
      arvoConciergeEnabled({ ARVO_CONCIERGE: "1", VERCEL_ENV: "production", ARVO_API_BASE: "https://partner.example", ARVO_API_KEY: "test-key" }),
      true,
    );
  });

  it("never places a hold or a booking request", async () => {
    await assert.rejects(() => holdArvoTable({}, { ARVO_ALLOW_HOLDS: "1" }), /disabled/);
    await assert.rejects(() => requestArvoBooking({}, { ARVO_ALLOW_HOLDS: "1" }), /disabled/);
  });
});
