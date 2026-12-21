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

  const questions: [string, { dinner?: boolean; when?: string; category?: string; kids?: boolean; city?: string }][] = [
    ["hvað er í gangi í kvöld", { dinner: false, when: "ikvold" }],
    ["tónleikar um helgina", { dinner: false, when: "helgin", category: "tonlist" }],
    ["bíó fyrir börn", { dinner: false, category: "kvikmyndir", kids: true }],
    ["borð fyrir tvo í miðbænum", { dinner: true, city: "Reykjavík" }],
    ["leikhús í kvöld", { category: "leikhus", when: "ikvold" }],
    ["hvað er í bíó í dag", { category: "kvikmyndir", when: "idag" }],
    ["tónleikar í reykjavík", { category: "tonlist", city: "Reykjavík" }],
    ["sýningar um helgina", { category: "syningar", when: "helgin" }],
    ["íþróttir í kvöld", { category: "ithrottir", when: "ikvold" }],
    ["kvöldverður í kvöld", { dinner: true, when: "ikvold" }],
  ];

  for (const [phrase, expectPlan] of questions) {
    it(`answers ${phrase} from published filters`, () => {
      const plan = planFromMessage(phrase);
      if (expectPlan.dinner != null) assert.equal(plan.dinner, expectPlan.dinner);
      if (expectPlan.when) assert.equal(plan.filters.when, expectPlan.when);
      if (expectPlan.category) assert.equal(plan.filters.category, expectPlan.category);
      if (expectPlan.kids) assert.equal(plan.filters.kids, true);
      if (expectPlan.city) assert.equal(plan.intent.city, expectPlan.city);
      assert.equal(plan.filters.q, undefined);
    });
  }
});
