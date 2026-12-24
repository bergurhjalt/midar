import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isGenericImageUrl, isSharedAcrossEvents, largerPosterUrl, largerVisitImage, pageImageCandidates } from "./pick";

describe("pageImageCandidates", () => {
  it("prefers og:image, then twitter, then JSON-LD, and drops a logo", () => {
    const html = `
      <meta property="og:image" content="https://cdn.example/logo.png">
      <meta name="twitter:image" content="https://cdn.example/show.jpg">
      <script type="application/ld+json">{"@type":"Event","image":"https://cdn.example/ld.jpg"}</script>
    `;
    assert.deepEqual(pageImageCandidates(html, "https://example.is/event"), ["https://cdn.example/show.jpg", "https://cdn.example/ld.jpg"]);
  });

  it("reads a calendar background image", () => {
    const html = `<div style="background-image:url('/static/calendar/images/xs/show.jpg')"></div>`;
    assert.deepEqual(pageImageCandidates(html, "https://www.visitakureyri.is/is/vidburdadagatal"), ["https://www.visitakureyri.is/static/calendar/images/xs/show.jpg"]);
  });
});

describe("generic and shared pictures", () => {
  it("rejects logos, placeholders and data URIs", () => {
    assert.equal(isGenericImageUrl("https://grapevine.is/wp-content/uploads/2026/03/g-crown-black.webp"), true);
    assert.equal(isGenericImageUrl("https://www.northiceland.is/static/sitemap/lg/abc-mnlogo.jpg"), true);
    assert.equal(isGenericImageUrl("data:image/png;base64,aaa"), true);
    assert.equal(isGenericImageUrl("https://cdn.tixly.com/is/tix/EventImages/Event_1.jpg"), false);
  });

  it("treats a picture on three different events as shared", () => {
    assert.equal(isSharedAcrossEvents(2), false);
    assert.equal(isSharedAcrossEvents(3), true);
  });
});

describe("larger published files", () => {
  it("asks Laugarásbíó for the 600 px poster", () => {
    assert.equal(largerPosterUrl("https://laugarasbio.is/assets/uploads/movies/400/dune.jpg"), "https://laugarasbio.is/assets/uploads/movies/600/dune.jpg");
  });

  it("asks Visit sites for the large calendar image", () => {
    assert.equal(largerVisitImage("https://www.northiceland.is/static/calendar/images/xs/submit_1.png"), "https://www.northiceland.is/static/calendar/images/lg/submit_1.png");
  });
});
