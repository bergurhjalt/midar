import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseIntent } from "./intent";
import { rangeFor } from "./time";

describe("parseIntent", () => {
  it("reads the dinner example without turning it into an event search", () => {
    const intent = parseIntent("rólegur kvöldverður fyrir tvo í 101 í kvöld");
    assert.equal(intent.dinner, true);
    assert.equal(intent.when, "ikvold");
    assert.equal(intent.postal, "101");
    assert.equal(intent.q, undefined);
  });

  it("maps a concert phrase onto time and category", () => {
    const intent = parseIntent("tónleikar í kvöld");
    assert.equal(intent.dinner, false);
    assert.equal(intent.when, "ikvold");
    assert.equal(intent.category, "tonlist");
  });

  it("reads an English concert phrase", () => {
    const intent = parseIntent("concerts tonight");
    assert.equal(intent.when, "ikvold");
    assert.equal(intent.category, "tonlist");
  });

  it("keeps an unknown title as search text", () => {
    const intent = parseIntent("Bríet");
    assert.equal(intent.q, "briet");
    assert.equal(intent.dinner, false);
  });
});

describe("rangeFor", () => {
  it("starts tonight at 17:00 when the clock is earlier", () => {
    const now = new Date("2026-12-21T12:00:00Z");
    const range = rangeFor("ikvold", now);
    assert.equal(range.from.toISOString(), "2026-12-21T17:00:00.000Z");
    assert.equal(range.to?.toISOString(), "2026-12-22T04:00:00.000Z");
  });

  it("keeps today open until 04:00 the next morning", () => {
    const now = new Date("2026-12-21T12:00:00Z");
    const range = rangeFor("idag", now);
    assert.equal(range.from.toISOString(), now.toISOString());
    assert.equal(range.to?.toISOString(), "2026-12-22T04:00:00.000Z");
  });
});
