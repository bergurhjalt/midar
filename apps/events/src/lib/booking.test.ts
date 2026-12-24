import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bookingAction, bookingUrl } from "./booking";

describe("booking action", () => {
  it("uses Book a table only for a real booking or Dineout URL", () => {
    assert.equal(bookingUrl("https://www.dineout.is/example"), "https://www.dineout.is/example");
    assert.equal(bookingUrl("https://stadur.is/book"), "https://stadur.is/book");
    assert.equal(bookingUrl("https://stadur.is/"), null);
  });

  it("falls back to Call, then Website, and never returns an empty action", () => {
    assert.equal(bookingAction({ website: "https://stadur.is/", phone: "555 1234" })?.kind, "call");
    assert.equal(bookingAction({ website: "https://stadur.is/", phone: null })?.kind, "website");
    assert.equal(bookingAction({ website: "https://stadur.is/", phone: null })?.labelIs, "Vefsíða");
    assert.equal(bookingAction({ website: "", phone: null }), null);
  });

  it("uses Panta borð for a Dineout or Noona booking page", () => {
    const dineout = bookingAction({ website: "https://www.dineout.is/stadur", phone: null });
    assert.equal(dineout?.labelIs, "Panta borð");
    assert.equal(dineout?.labelEn, "Book a table");
    const noona = bookingAction({ website: "https://noona.is/stadur", phone: null });
    assert.equal(noona?.labelIs, "Panta borð");
    assert.equal(noona?.labelEn, "Book a table");
  });

  it("uses an ARVO booking URL only when one is passed in", () => {
    const action = bookingAction({ website: "https://stadur.is/", phone: "555" }, "https://partner.example/book");
    assert.equal(action?.kind, "book");
    assert.equal(action?.href, "https://partner.example/book");
  });

  it("never throws on a booking or website URL that does not parse", () => {
    assert.equal(bookingAction({ website: "not a url", phone: null, bookingUrl: "https://" }), null);
    assert.equal(bookingAction({ website: "javascript:alert(1)", phone: null }), null);
    assert.equal(bookingAction({ website: "https://stadur.is/", phone: null, bookingUrl: "https://" })?.kind, "website");
    assert.equal(bookingAction({ website: "https://stadur.is/", phone: null }, "https://")?.kind, "website");
  });
});
