import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { safeExternalUrl, safeLinkHref } from "./safe-url";

describe("safe outside links", () => {
  it("lets only http(s) links into an href", () => {
    assert.equal(safeLinkHref("https://harpa.is/"), "https://harpa.is/");
    assert.equal(safeLinkHref("http://gamli-vefur.is"), "http://gamli-vefur.is/");
    assert.equal(safeLinkHref("javascript:alert(1)"), null);
    assert.equal(safeLinkHref("data:text/html,hi"), null);
    assert.equal(safeLinkHref("not a url"), null);
    assert.equal(safeLinkHref(""), null);
    assert.equal(safeLinkHref(null), null);
  });

  it("allows http for partner links only outside production", () => {
    assert.equal(safeExternalUrl("https://partner.example/x", { NODE_ENV: "production" }), "https://partner.example/x");
    assert.equal(safeExternalUrl("http://partner.example/x", { NODE_ENV: "production" }), null);
    assert.equal(safeExternalUrl("http://partner.example/x", { NODE_ENV: "development" }), "http://partner.example/x");
    assert.equal(safeExternalUrl("javascript:alert(1)", { NODE_ENV: "development" }), null);
  });
});
