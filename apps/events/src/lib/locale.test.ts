import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fill, localize, switchLanguage } from "./locale";

describe("localize", () => {
  it("keeps the query on the English front page (the /en tabs keep ?hvenaer=)", () => {
    assert.equal(localize("/?hvenaer=helgin", "en"), "/en?hvenaer=helgin");
    assert.equal(localize("/?hvenaer=helgin&rodun=vinsaelt", "en"), "/en?hvenaer=helgin&rodun=vinsaelt");
    assert.equal(localize("/en?hvenaer=helgin", "en"), "/en?hvenaer=helgin");
    assert.equal(localize("/", "en"), "/en");
    assert.equal(localize("/vidburdir?sida=2", "en"), "/en/events?sida=2");
    assert.equal(localize("/?hvenaer=helgin", "is"), "/?hvenaer=helgin");
  });
  it("gives the privacy page its English path", () => {
    assert.equal(localize("/personuvernd", "en"), "/en/privacy");
    assert.equal(switchLanguage("/en/privacy", "is"), "/personuvernd");
  });
});

describe("switchLanguage", () => {
  it("keeps the search query", () => {
    assert.equal(switchLanguage("/leit", "en", "?q=harpa"), "/en/search?q=harpa");
    assert.equal(switchLanguage("/en/search", "is", "q=harpa"), "/leit?q=harpa");
    assert.equal(switchLanguage("/en", "is", "?hvenaer=ikvold"), "/?hvenaer=ikvold");
    assert.equal(switchLanguage("/vidburdir", "en", "?"), "/en/events");
  });
});

describe("fill", () => {
  it("fills placeholders and leaves unknown ones", () => {
    assert.equal(fill("Vista {title}", { title: "Dúndur" }), "Vista Dúndur");
    assert.equal(fill("{n} af {total}", { n: 24, total: 310 }), "24 af 310");
    assert.equal(fill("{missing}", {}), "{missing}");
  });
});
