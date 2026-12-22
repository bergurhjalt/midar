import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EN_SEGMENT, oldEnglishPath, toEnglishPath, toIcelandicPath } from "./en-path";

describe("English paths", () => {
  it("maps every old Icelandic slug under /en to an English slug", () => {
    for (const [is, en] of Object.entries(EN_SEGMENT)) {
      assert.equal(toEnglishPath(`/${is}`), `/${en}`);
      assert.equal(toIcelandicPath(`/${en}/x`), `/${is}/x`);
      assert.equal(oldEnglishPath(`/en/${is}`), `/en/${en}`);
      assert.equal(oldEnglishPath(`/en/${is}/stadur`), `/en/${en}/stadur`);
    }
  });

  it("leaves an English slug alone", () => {
    assert.equal(oldEnglishPath("/en/food-and-drink"), null);
    assert.equal(oldEnglishPath("/en/ideas"), null);
  });
});
