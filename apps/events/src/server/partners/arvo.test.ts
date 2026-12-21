import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { arvoStatus, searchArvo } from "./arvo";

describe("arvo partner", () => {
  it("stays unconfigured without env vars", () => {
    assert.deepEqual(arvoStatus({}), { configured: false, reason: "missing-env" });
  });

  it("does not treat a key as a published endpoint", () => {
    assert.equal(arvoStatus({ ARVO_API_KEY: "placeholder", ARVO_API_BASE: "https://example.invalid" }).reason, "no-public-endpoint");
  });

  it("returns no listings", async () => {
    assert.deepEqual(await searchArvo(), []);
  });
});
