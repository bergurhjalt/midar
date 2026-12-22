import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { arvoConciergeEnabled, arvoStatus, hasTestMarker, holdArvoTable, requestArvoBooking, searchArvo } from "./arvo-core";

const production = { VERCEL_ENV: "production", ARVO_API_BASE: "https://partner.example", ARVO_API_KEY: "partner-key" };

describe("arvo partner", () => {
  it("defaults to staging when the base URL is unset outside production", () => {
    const status = arvoStatus({});
    assert.equal(status.reason, "ready");
    assert.equal(status.base, "https://arvo-staging.fly.dev");
  });

  it("stays off in production when the ARVO vars are missing", () => {
    assert.equal(arvoStatus({ VERCEL_ENV: "production" }).configured, false);
    assert.equal(arvoStatus({ VERCEL_ENV: "production" }).base, null);
    assert.equal(arvoStatus({ VERCEL_ENV: "production", ARVO_API_BASE: "https://partner.example" }).reason, "missing-env");
  });

  it("rejects a staging URL in production", () => {
    assert.equal(arvoStatus({ ...production, ARVO_API_BASE: "https://arvo-staging.fly.dev" }).reason, "blocked-staging");
    assert.equal(arvoStatus({ ...production, ARVO_API_BASE: "https://example.fly.dev" }).reason, "blocked-staging");
  });

  it("accepts a production base URL that is not staging", () => {
    const status = arvoStatus(production);
    assert.equal(status.reason, "ready");
    assert.equal(status.base, "https://partner.example");
  });

  it("does not search when production is unconfigured", async () => {
    assert.deepEqual(await searchArvo({}, { VERCEL_ENV: "production" }), []);
  });

  it("returns no vendors when ARVO fails", async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async () => {
      throw new Error("timeout");
    }) as typeof fetch;
    try {
      assert.deepEqual(await searchArvo({}, production), []);
    } finally {
      globalThis.fetch = original;
    }
  });

  it("filters GROK TEST items in production and keeps a real name", async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          result: {
            structuredContent: {
              results: [
                { key: "real-hall", name: "Salurinn", town: "Kópavogur" },
                { key: "grok-test-hall", name: "GROK TEST Hall" },
                { key: "marked", name: "Venue [TEST]" },
                { key: "contest-house", name: "Contest House" },
              ],
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      )) as typeof fetch;
    try {
      const hits = await searchArvo({}, production);
      assert.deepEqual(
        hits.map((hit) => hit.key),
        ["real-hall", "contest-house"],
      );
    } finally {
      globalThis.fetch = original;
    }
  });

  it("treats NODE_ENV=production without VERCEL_ENV as production: no staging default, no staging URL", () => {
    assert.equal(arvoStatus({ NODE_ENV: "production" }).configured, false);
    assert.equal(arvoStatus({ NODE_ENV: "production" }).base, null);
    assert.equal(arvoStatus({ NODE_ENV: "production", ARVO_API_BASE: "https://arvo-staging.fly.dev", ARVO_API_KEY: "k" }).reason, "blocked-staging");
    assert.equal(arvoStatus({ NODE_ENV: "production", ARVO_API_BASE: "https://partner.example", ARVO_API_KEY: "k" }).reason, "ready");
  });

  it("keeps the staging default for a Vercel preview build", () => {
    assert.equal(arvoStatus({ NODE_ENV: "production", VERCEL_ENV: "preview" }).base, "https://arvo-staging.fly.dev");
  });

  it("refuses an http base in production", () => {
    assert.equal(arvoStatus({ NODE_ENV: "production", ARVO_API_BASE: "http://partner.example", ARVO_API_KEY: "k" }).configured, false);
  });

  it("drops a profile URL that is not https in production", async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({ result: { structuredContent: { results: [
          { key: "a", name: "Salurinn", profileUrl: "javascript:alert(1)" },
          { key: "b", name: "Harpa", profileUrl: "http://partner.example/harpa" },
          { key: "c", name: "Hof", profileUrl: "https://partner.example/hof" },
        ] } } }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      )) as typeof fetch;
    try {
      const hits = await searchArvo({}, { NODE_ENV: "production", ARVO_API_BASE: "https://partner.example", ARVO_API_KEY: "k" });
      assert.deepEqual(hits.map((h) => [h.key, h.profileUrl]), [["a", null], ["b", null], ["c", "https://partner.example/hof"]]);
    } finally {
      globalThis.fetch = original;
    }
  });

  it("treats only explicit markers as test data", () => {
    assert.equal(hasTestMarker("GROK TEST Hall"), true);
    assert.equal(hasTestMarker("grok-test-hall"), true);
    assert.equal(hasTestMarker("Venue [TEST]"), true);
    assert.equal(hasTestMarker("staging hall"), true);
    assert.equal(hasTestMarker("Contest House"), false);
    assert.equal(hasTestMarker("Salurinn"), false);
  });

  it("shows ARVO sections only when the concierge flag is on", () => {
    assert.equal(arvoConciergeEnabled({}), false);
    assert.equal(arvoConciergeEnabled({ ARVO_CONCIERGE: "1" }), true);
    assert.equal(arvoConciergeEnabled({ ARVO_CONCIERGE: "1", VERCEL_ENV: "production" }), false);
    assert.equal(arvoConciergeEnabled({ ...production, ARVO_CONCIERGE: "1" }), true);
  });

  it("never places a hold or a booking request", async () => {
    await assert.rejects(() => holdArvoTable({}, { ARVO_ALLOW_HOLDS: "1" }), /disabled/);
    await assert.rejects(() => requestArvoBooking({}, { ARVO_ALLOW_HOLDS: "1" }), /disabled/);
  });
});
