import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { giftLine, parseGiftFeed, staticHighlights } from "./gifts";

describe("gifts", () => {
  it("keeps the static page to a few highlights", () => {
    const gifts = staticHighlights();
    assert.equal(gifts.length, 6);
    for (const gift of gifts) {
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

  it("reads at most six feed rows and ignores a row without a link", () => {
    const gifts = parseGiftFeed({
      items: [
        { name: "Ein", url: "https://gefagjof.is/gjafir/ein", seller: "Staður", priceFrom: 1000, image: "https://example.com/x.jpg" },
        { name: "Vantar slóð" },
        { name: "Tvö", url: "https://gefagjof.is/gjafir/tvo" },
        { name: "Þrjú", url: "https://gefagjof.is/gjafir/thrju" },
        { name: "Fjögur", url: "https://gefagjof.is/gjafir/fjogur" },
        { name: "Fimm", url: "https://gefagjof.is/gjafir/fimm" },
        { name: "Sex", url: "https://gefagjof.is/gjafir/sex" },
        { name: "Sjö", url: "https://gefagjof.is/gjafir/sjo" },
      ],
    });
    assert.equal(gifts.length, 6);
    assert.equal(gifts[0]?.name, "Ein");
    assert.equal(gifts.some((gift) => gift.name === "Sjö"), false);
  });
});
