import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { titleParts, venueMatch } from "./dedupe";

const at = (venue_id: string | null, venue_name: string | null, placeholder = false, title = "Jólatónleikar") => ({ venue_id, venue_name, placeholder, title });

describe("dedupe venue guard", () => {
  it("never calls a placeholder venue the same place, so it is never merged on the venue", () => {
    assert.equal(venueMatch(at("p1", "Óþekktur staður, Akureyri", true), at("p1", "Óþekktur staður, Akureyri", true)), "unknown");
    assert.equal(venueMatch(at("p1", "Óþekktur staður", true), at("v2", "Hof")), "unknown");
    assert.equal(venueMatch(at("v2", "Hof"), at("p1", "Óþekktur staður", true)), "unknown");
  });

  it("matches the same real venue and tells different ones apart", () => {
    assert.equal(venueMatch(at("v1", "Harpa"), at("v1", "Harpa")), "same");
    assert.equal(venueMatch(at("v1", "Harpa"), at("v2", "Hof")), "different");
    assert.equal(venueMatch(at(null, null), at("v2", "Hof")), "unknown");
  });
});

describe("titleParts", () => {
  it("splits on separators with spaces around them, not inside hyphenated words", () => {
    assert.ok(titleParts("Jólatónleikar | Harpa").includes("harpa"));
    assert.ok(titleParts("Jólatónleikar - Harpa").includes("harpa"));
    assert.ok(titleParts("Jólatónleikar: Harpa").includes("harpa"));
    assert.deepEqual(titleParts("Hip-hop kvöld"), [titleParts("Hip-hop kvöld")[0]]);
  });
});
