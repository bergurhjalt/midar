import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatPlace, townSuffix } from "./place-name";
import { placedPhrase } from "./venue-case";

describe("card place line", () => {
  it("does not repeat a town the venue name already carries", () => {
    assert.equal(formatPlace("Ráðhústorg, Akureyri", "Akureyri"), "Ráðhústorg, Akureyri");
    assert.equal(formatPlace(["Ráðhústorg, Akureyri", "Akureyri"], "Akureyri"), "Ráðhústorg, Akureyri");
    assert.equal(formatPlace("Ráðhústorg, Akureyri · Akureyri", "Akureyri"), "Ráðhústorg, Akureyri");
    assert.equal(formatPlace(["Akureyri", "Ráðhústorg, Akureyri"], null), "Ráðhústorg, Akureyri");
  });

  it("adds the town when no name says it", () => {
    assert.equal(formatPlace("Græni hatturinn", "Akureyri"), "Græni hatturinn · Akureyri");
    assert.equal(formatPlace("Hof menningarhús Akureyri", "Akureyri"), "Hof menningarhús Akureyri");
  });

  it("keeps two different venues and drops exact repeats", () => {
    assert.equal(formatPlace(["Sambíóin Kringlunni", "Sambíóin Egilshöll", "Sambíóin Kringlunni"], "Reykjavík"), "Sambíóin Kringlunni · Sambíóin Egilshöll · Reykjavík");
    assert.equal(formatPlace(null, "Reykjavík"), "Reykjavík");
    assert.equal(formatPlace([], null), "");
  });
});


describe("place phrases without declension", () => {
  it("uses the known dative or a colon", () => {
    assert.equal(placedPhrase("Viðburðir", "Harpa", "is"), "Viðburðir í Hörpu");
    assert.equal(placedPhrase("Matur og bíó", "Grasagarðurinn í Reykjavík", "is"), "Matur og bíó: Grasagarðurinn í Reykjavík");
    assert.equal(placedPhrase("Events", "Grasagarðurinn í Reykjavík", "en"), "Events at Grasagarðurinn í Reykjavík");
    assert.equal(placedPhrase("Dagskrá", null, "is"), "Dagskrá");
  });
});

describe("photo credit", () => {
  it("shows a host instead of a raw URL", async () => {
    const { creditLabel } = await import("./images");
    assert.equal(creditLabel("https://images.markus.live/mcswebsites.blob width=700&height=400"), "images.markus.live");
    assert.equal(creditLabel("Tix"), "Tix");
    assert.equal(creditLabel(null), "");
  });
});

describe("town after a linked venue name", () => {
  it("is left out when the venue name carries the town", () => {
    assert.equal(townSuffix("Sambíóin Akureyri", "Akureyri"), null);
    assert.equal(townSuffix("Ráðhústorg, Akureyri", "Akureyri"), null);
  });
  it("is added when no name says it", () => {
    assert.equal(townSuffix("Sambíóin Kringlunni", "Reykjavík"), "Reykjavík");
    assert.equal(townSuffix("Græni hatturinn", "Akureyri"), "Akureyri");
    assert.equal(townSuffix("Græni hatturinn", null), null);
  });
});
