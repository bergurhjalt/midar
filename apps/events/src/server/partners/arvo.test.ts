import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { arvoStatus, holdArvoTable, requestArvoBooking, searchArvo } from "./arvo";

describe("arvo partner", () => {
  it("stays off without a base URL", () => {
    assert.equal(arvoStatus({}).reason, "missing-env");
  });

  it("refuses production hosts", () => {
    assert.equal(arvoStatus({ ARVO_API_BASE: "https://arvo.is" }).reason, "blocked-host");
    assert.equal(arvoStatus({ ARVO_API_BASE: "https://arvo.events" }).reason, "blocked-host");
  });

  it("accepts staging", () => {
    assert.equal(arvoStatus({ ARVO_API_BASE: "https://arvo-staging.fly.dev" }).reason, "ready");
  });

  it("does not search when unconfigured", async () => {
    assert.deepEqual(await searchArvo({}, {}), []);
  });

  it("refuses holds and booking requests by default", async () => {
    await assert.rejects(() => holdArvoTable({}, { ARVO_API_BASE: "https://arvo-staging.fly.dev" }), /disabled/);
    await assert.rejects(() => requestArvoBooking({}, { ARVO_API_BASE: "https://arvo-staging.fly.dev" }), /disabled/);
  });
});
