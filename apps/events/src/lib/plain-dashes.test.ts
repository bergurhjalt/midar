import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { eventTitle } from "./i18n";
import { plainDashes } from "./plain-dashes";
import { fitTitle } from "./seo";

describe("plainDashes", () => {
  it("turns a spaced en or em dash into a spaced hyphen", () => {
    assert.equal(plainDashes("BEILI LIU – BREATHING WATER"), "BEILI LIU - BREATHING WATER");
    assert.equal(plainDashes("OUROBOROS — Caput Ensemble"), "OUROBOROS - Caput Ensemble");
  });

  it("turns an unspaced en or em dash into a hyphen", () => {
    assert.equal(plainDashes("Valur–ÍR"), "Valur-ÍR");
    assert.equal(plainDashes("2026—2027"), "2026-2027");
  });

  it("leaves a stored title unchanged and renders the hyphen", () => {
    const stored = { title: "Schumann – Dichterliebe", titleEn: null };
    assert.equal(eventTitle(stored, "is"), "Schumann - Dichterliebe");
    assert.equal(stored.title, "Schumann – Dichterliebe");
  });

  it("keeps long dashes out of the document title", () => {
    const title = fitTitle(["Valur – ÍR", "Valsvöllur"]);
    assert.equal(title.includes("–") || title.includes("—"), false);
    assert.match(title, /Valur - ÍR/);
  });
});
