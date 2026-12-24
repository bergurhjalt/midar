import { expect, test } from "@playwright/test";

const LANGS = ["de", "fr", "es", "it", "pl", "zh", "ja"] as const;

/** UI words that must not appear on a translated page. Source titles may still be Icelandic or English. */
const FORBIDDEN = [
  "Panta borð",
  "Hringja",
  "Vefsíða",
  "hjá Dineout",
  "Book a table",
  "No admission charge",
  "Your evening",
  "At the cinema",
  "closing UNCONFIRMED",
  "Italian matur",
  "Alla þriðjudaga",
  "Tillaga: byrja",
  "Kvöldið þitt",
  "Hugmyndir fyrir kvöldið",
  "og 2 fleiri",
  "Restaurant page",
];

const PATHS = ["/", "/matur-og-drykkur", "/hugmyndir", "/stadir", "/vidburdir"];

test.describe("translated pages", () => {
  for (const lang of LANGS) {
    test(`${lang} key pages do not show leftover Icelandic or English UI`, async ({ page }) => {
      for (const path of PATHS) {
        const response = await page.goto(`/${lang}${path === "/" ? "" : path}`);
        expect(response?.ok(), `${lang}${path}`).toBeTruthy();
        const chrome = await page.locator("header, nav, footer, [data-booking], button, a").allInnerTexts();
        const text = chrome.join("\n");
        for (const word of FORBIDDEN) {
          expect(text, `${lang}${path} contains ${word}`).not.toContain(word);
        }
      }
    });
  }
});
