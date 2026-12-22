import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clientStrings } from "./client-strings";

const keys = (o: unknown, prefix = ""): string[] =>
  o && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`])) : [];

describe("clientStrings", () => {
  it("is plain data that survives JSON (no functions reach the client)", () => {
    for (const lang of ["is", "en"] as const) {
      const s = clientStrings(lang);
      assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
    }
  });
  it("has the same keys in both languages", () => {
    assert.deepEqual(keys(clientStrings("is")).sort(), keys(clientStrings("en")).sort());
  });
});
