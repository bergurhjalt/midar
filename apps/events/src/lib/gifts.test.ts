import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { giftLine, giftSnapshot } from "./gifts";

describe("gifts", () => {
  it("keeps only gifts with a public gefagjof.is page", () => {
    assert.ok(giftSnapshot.items.length > 0);
    for (const gift of giftSnapshot.items) {
      assert.ok(gift.name);
      assert.match(gift.url, /^https:\/\/gefagjof\.is\/gjafir\//);
    }
  });

  it("writes a line from the seller, place and stated price", () => {
    const line = giftLine(
      {
        id: "gjafakort-salt-og-reykur",
        name: "Gjafakort á Salt & Reyk",
        seller: "Salt & Reykur",
        place: "Reykjavík",
        priceFrom: 5000,
        priceTo: 60000,
        url: "https://gefagjof.is/gjafir/gjafakort-salt-og-reykur",
      },
      "is",
    );
    assert.equal(line, "Salt & Reykur · Reykjavík · Frá 5.000 kr.");
  });

  it("omits a price the source did not state", () => {
    const line = giftLine(
      {
        id: "x",
        name: "Gjafabréf",
        seller: "Staður",
        place: null,
        priceFrom: null,
        priceTo: null,
        url: "https://gefagjof.is/gjafir/x",
      },
      "en",
    );
    assert.equal(line, "Staður");
  });
});
