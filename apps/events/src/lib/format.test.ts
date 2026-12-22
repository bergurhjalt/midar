import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatGenreList, formatNumericDate, formatPrice } from "./format";
import { formatDateHeading, formatRange, formatWeekdayDate } from "./time";
import { displayName, formatAddress, placeName, rankAreas } from "./place-name";

describe("formatPrice", () => {
  it("hides a zero from-price and keeps the stated positive price", () => {
    assert.equal(formatPrice(0, 6900, false, "is"), "6.900 kr.");
  });

  it("hides a missing or zero price", () => {
    assert.equal(formatPrice(0, 0, true, "is"), null);
    assert.equal(formatPrice(null, null, false, "is"), null);
  });

  it("shows a real range", () => {
    assert.equal(formatPrice(4900, 7900, false, "is"), "Frá 4.900 kr.");
  });
});

describe("formatGenreList", () => {
  it("uses sentence case in Icelandic", () => {
    assert.equal(formatGenreList(["Hasar", "Vísindaskáldskapur"], "is"), "Hasar, vísindaskáldskapur");
  });

  it("names genres in English on English pages, and leaves out the ones it cannot name", () => {
    assert.equal(formatGenreList(["Action", "Science Fiction"], "en"), "Action, Science Fiction");
    assert.equal(formatGenreList(["action", "science fiction"], "en"), "Action, Science Fiction");
    assert.equal(formatGenreList(["Hasar", "Vísindaskáldskapur"], "en"), "Action, Science Fiction");
    assert.equal(formatGenreList(["Gullmolar", "Fantasía", "Skvísubíó"], "en"), "Classics, Fantasy");
    assert.equal(formatGenreList(["Spenna", "Spennumynd"], "en"), "Thriller");
    assert.equal(formatGenreList(["Skvísubíó"], "en"), "");
  });
});

describe("formatRange", () => {
  it("includes the year when the run ends in another year", () => {
    const line = formatRange({ rangeStart: "2026-11-01", rangeEnd: "2027-12-12", kind: "exhibition" }, new Date("2026-12-21T12:00:00Z"), "is");
    assert.match(line, /2027/);
    assert.equal(line.includes("—"), false);
  });
});

describe("formatDateHeading", () => {
  it("writes 21. des. and 21 Dec", () => {
    const day = new Date("2026-12-21T12:00:00Z");
    assert.equal(formatDateHeading(day, "is"), "21. des.");
    assert.equal(formatDateHeading(day, "en"), "21 Dec");
  });

  it("keeps every Icelandic month lowercase and capitalizes only the weekday", () => {
    for (let month = 0; month < 12; month++) {
      const day = new Date(Date.UTC(2026, month, 15, 12));
      const heading = formatDateHeading(day, "is");
      const monthName = heading.replace(/^15\.\s/, "");
      assert.equal(monthName, monthName.toLocaleLowerCase("is-IS"));
      assert.equal(/[A-ZÁÉÍÓÚÝÞÆÖ]/.test(monthName), false);
      const line = formatWeekdayDate(day, "is");
      assert.equal(line.endsWith(heading), true);
      assert.equal(line.slice(0, 1), line.slice(0, 1).toLocaleUpperCase("is-IS"));
      assert.equal(line.includes("Des."), false);
    }
  });
});

describe("place names", () => {
  it("writes postcode and town without a comma and collapses dative place names", () => {
    assert.equal(formatAddress("Austurstræti", "3", "101", "Reykjavík"), "Austurstræti 3, 101 Reykjavík");
    assert.equal(formatAddress("Móar", null, "301", "Akranes"), "Móar, 301 Akranes");
    assert.equal(placeName("Egilsstöðum"), "Egilsstaðir");
    assert.equal(placeName("grindavík"), "Grindavík");
    assert.deepEqual(rankAreas(["Kópavogur", "Egilsstöðum", "Reykjavík", "Egilsstaðir"]), ["Reykjavík", "Kópavogur", "Egilsstaðir"]);
    assert.equal(displayName("Höllin Í Vestmannaeyjum"), "Höllin í Vestmannaeyjum");
  });
});

describe("formatNumericDate", () => {
  it("writes a day as 21.12.2026", () => {
    assert.equal(formatNumericDate("2026-12-21"), "21.12.2026");
    assert.equal(formatNumericDate("2026-01-05"), "05.01.2026");
  });
});
