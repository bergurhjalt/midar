import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fetchForecastXml } from "../lib/weather-fetch";
import { parseForecastXml } from "../lib/weather";

describe("weather fetch failure", () => {
  it("returns null when the vedur.is fetch fails", async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async () => {
      throw new Error("offline");
    }) as typeof fetch;
    try {
      const xml = await fetchForecastXml(1, "is");
      assert.equal(xml, null);
      assert.equal(parseForecastXml(xml ?? ""), null);
    } finally {
      globalThis.fetch = original;
    }
  });
});
