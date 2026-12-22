import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Database } from "@midar/db";
import type { Adapter } from "./adapters/types";
import { ADAPTERS, enabledAdapters, getAdapter, resolveAdapter } from "./registry";
import { runSource } from "./runner";

describe("disabled adapters", () => {
  it("hsi.is is disabled (robots.txt forbids /api/) but still registered for its label and policy", () => {
    const hsi = getAdapter("hsi.is");
    assert.ok(hsi?.disabled);
    assert.equal(resolveAdapter("hsi")?.name, "hsi.is");
    assert.equal(hsi?.contentPolicy, "full");
  });

  it("enabledAdapters leaves out exactly the disabled ones", () => {
    const names = enabledAdapters().map((a) => a.name);
    assert.ok(!names.includes("hsi.is"));
    assert.ok(names.includes("graenihatturinn.is"));
    assert.equal(names.length, ADAPTERS.filter((a) => !a.disabled).length);
  });

  it("runSource refuses a disabled adapter before any request or database use", async () => {
    let fetched = false;
    const adapter: Adapter = {
      ...getAdapter("hsi.is")!,
      fetch: async function* () {
        fetched = true;
        yield* [];
      },
    };
    // Any database call would throw: the refusal must come first.
    const db = new Proxy({}, { get: () => { throw new Error("database touched"); } }) as unknown as Database;
    const report = await runSource(adapter, { trigger: "cli", db });
    assert.equal(report.status, "failed");
    assert.match(report.error ?? "", /^disabled: robots\.txt/);
    assert.equal(report.requests, 0);
    assert.equal(report.cancelled, 0);
    assert.equal(fetched, false);
  });
});
