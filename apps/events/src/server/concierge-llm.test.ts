import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { conciergeMode, groundedIntro } from "./concierge-llm";

const pick = { title: "Vitringarnir 3", when: "Í kvöld", place: "Harpa", price: null, href: "/vidburdir/x", external: false };

describe("concierge llm", () => {
  it("stays rule-based when the provider is unset", () => {
    assert.deepEqual(conciergeMode({}), { mode: "rules" });
  });

  it("stays rule-based when the key is missing", () => {
    assert.equal(conciergeMode({ CONCIERGE_LLM_PROVIDER: "openai" }).mode, "rules");
  });

  it("uses openai only when the provider and a key are set", () => {
    const mode = conciergeMode({ CONCIERGE_LLM_PROVIDER: "openai", OPENAI_API_KEY: "test-key" });
    assert.equal(mode.mode, "openai");
  });

  it("drops an intro that names a listing the search did not return", () => {
    assert.equal(groundedIntro('Farðu á "Óþekktur viðburður".', [pick]), null);
    assert.equal(groundedIntro('Í kvöld er "Vitringarnir 3" í Hörpu.', [pick]), 'Í kvöld er "Vitringarnir 3" í Hörpu.');
  });
});
