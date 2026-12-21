import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { planFromMessage } from "./concierge";

describe("planFromMessage", () => {
  it("plans tonight's concerts from the phrase", () => {
    const plan = planFromMessage("tónleikar í kvöld");
    assert.equal(plan.dinner, false);
    assert.equal(plan.filters.when, "ikvold");
    assert.equal(plan.filters.category, "tonlist");
  });

  it("does not turn a dinner request into an event search", () => {
    const plan = planFromMessage("rólegur kvöldverður fyrir tvo í 101 í kvöld");
    assert.equal(plan.dinner, true);
    assert.equal(plan.filters.when, "ikvold");
  });
});
