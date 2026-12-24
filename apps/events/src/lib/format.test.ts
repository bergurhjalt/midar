import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatAgeRating, formatDateRange, formatGenreList, formatKr, formatNumericDate, formatPrice, sellerName } from "./format";
import { festivalDescription } from "./festival-copy";
import { t } from "./i18n";
import { factSummary, NO_ADMISSION } from "./summary";
import { textLang } from "./text-lang";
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

  it("writes English prices as 14,999 ISK, never with Icelandic separators", () => {
    assert.equal(formatKr(14999, "en"), "14,999 ISK");
    assert.equal(formatKr(14999, "is"), "14.999 kr.");
    assert.equal(formatPrice(6990, 9900, false, "en"), "From 6,990 ISK");
    assert.equal(`${t("en").tickets} · ${formatPrice(4900, 4900, false, "en")}`, "Tickets · 4,900 ISK");
  });

  it("names the price filters without a dash", () => {
    assert.equal(t("is").filters.prices["3000-8000"], "3.000 til 8.000 kr.");
    assert.deepEqual(t("en").filters.prices, { okeypis: "No ticket sale", "undir-3000": "Under 3,000 ISK", "3000-8000": "3,000 to 8,000 ISK", "yfir-8000": "Over 8,000 ISK" });
  });
});

describe("formatDateRange", () => {
  it("writes 5. til 7. nóvember and 5 to 7 November", () => {
    const from = new Date("2026-11-05T12:00:00Z");
    const to = new Date("2026-11-07T12:00:00Z");
    assert.equal(formatDateRange(from, to, "is"), "5. til 7. nóvember");
    assert.equal(formatDateRange(from, to, "en"), "5 to 7 November");
  });

  it("names both months across a month and one date for one day", () => {
    assert.equal(formatDateRange(new Date("2026-10-30T12:00:00Z"), new Date("2026-11-02T12:00:00Z"), "is"), "30. okt. til 2. nóv.");
    assert.equal(formatDateRange(new Date("2026-10-30T12:00:00Z"), new Date("2026-11-02T12:00:00Z"), "en"), "30 Oct to 2 Nov");
    assert.equal(formatDateRange(new Date("2026-11-05T12:00:00Z"), new Date("2026-11-05T12:00:00Z"), "en"), "5 November");
  });
});

describe("formatAgeRating", () => {
  it("translates the cinema ratings on English pages and keeps them in Icelandic", () => {
    assert.equal(formatAgeRating("Leyfð", "en"), "All ages");
    assert.equal(formatAgeRating("Bönnuð innan 9 ára", "en"), "Not suitable under 9");
    assert.equal(formatAgeRating("Bönnuð innan 12 ára", "en"), "Not suitable under 12");
    assert.equal(formatAgeRating("Óákveðið", "en"), "Not yet rated");
    assert.equal(formatAgeRating("Bönnuð innan 12 ára", "is"), "Bönnuð innan 12 ára");
    assert.equal(formatAgeRating(null, "en"), null);
  });

  it("names the Icelandic genres in English", () => {
    assert.equal(formatGenreList(["Gaman", "Hasar", "Ævintýri", "Teiknimynd", "Fantasía", "Fjölskyldumynd"], "en"), "Comedy, Action, Adventure, Animation, Fantasy, Family");
  });
});

describe("sellerName", () => {
  it("names the seller from the ticket link and falls back to the host", () => {
    assert.equal(sellerName("https://checkout.tix.is/x"), "Tix");
    assert.equal(sellerName("https://www.sambio.is/m"), "Sambíóin");
    assert.equal(sellerName("https://eu.internet-ticketing.com/x"), "eu.internet-ticketing.com");
    assert.equal(sellerName("ekki slóð"), null);
  });
});

describe("no admission charge", () => {
  it("says whose word it is and never says free", () => {
    const line = factSummary({ occurrenceCount: 1, isFree: true, priceMin: 0, priceMax: 0 }, "is");
    assert.equal(line, "Enginn aðgangseyrir (skv. skipuleggjanda).");
    assert.equal(NO_ADMISSION.en, "No admission charge (per organiser)");
    assert.doesNotMatch(Object.values(NO_ADMISSION).join(" "), /ókeypis|frítt|free/i);
  });
});

describe("festivalDescription", () => {
  const defs = [{ slug: "h", name: "H", startsOn: "2026-11-05", endsOn: "2026-11-07", description: "Ný íslensk lýsing.", descriptionEn: "New English text.", replaces: ["Gömul lýsing, ókeypis."] }];

  it("shows our own text in the reader's language, also over an earlier seeded version", () => {
    assert.deepEqual(festivalDescription({ slug: "h", description: "Gömul lýsing, ókeypis." }, "en", defs), { text: "New English text.", lang: "en" });
    assert.deepEqual(festivalDescription({ slug: "h", description: null }, "is", defs), { text: "Ný íslensk lýsing.", lang: "is" });
  });

  it("falls back to English for editorial text, and hides Icelandic on the other languages", () => {
    assert.equal(festivalDescription({ slug: "h", description: "Ritstjórinn skrifaði þetta." }, "en", defs), null);
    assert.equal(festivalDescription({ slug: "h", description: "Ritstjórinn skrifaði þetta." }, "de", defs), null);
    assert.deepEqual(festivalDescription({ slug: "h", description: "Ritstjórinn skrifaði þetta.", descriptionI18n: { en: "The editor wrote this." } }, "de", defs), { text: "The editor wrote this.", lang: "en" });
    assert.deepEqual(festivalDescription({ slug: "h", description: "Ritstjórinn skrifaði þetta.", descriptionI18n: { en: "The editor wrote this.", de: "Die Redaktion schrieb das." } }, "de", defs), { text: "Die Redaktion schrieb das.", lang: "de" });
  });

  it("has no free wording in the shipped festival copy", () => {
    const shown = festivalDescription({ slug: "iceland-airwaves-2026", description: null }, "en");
    assert.match(shown?.text ?? "", /no admission charge/);
    assert.doesNotMatch(shown?.text ?? "", /free/i);
    assert.doesNotMatch(festivalDescription({ slug: "iceland-airwaves-2026", description: null }, "is")?.text ?? "", /ókeypis/i);
    const german = festivalDescription({ slug: "iceland-airwaves-2026", description: null }, "de");
    assert.equal(german?.lang, "de");
    assert.match(german?.text ?? "", /Eintritt/);
    assert.doesNotMatch(german?.text ?? "", /Tónlistarhátíðin/);
  });
});

describe("textLang", () => {
  it("tells an Icelandic source text from an English one", () => {
    assert.equal(textLang("Tónleikar í Hörpu þar sem hljómsveitin leikur jólalög fyrir alla fjölskylduna."), "is");
    assert.equal(textLang("The band plays its new album in full, with guests from the Reykjavík scene and a late DJ set."), "en");
    assert.equal(textLang(""), "is");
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
