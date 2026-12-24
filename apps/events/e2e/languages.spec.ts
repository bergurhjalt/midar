import { expect, test } from "@playwright/test";

const LANGS = ["is", "en", "de", "fr", "es", "it", "pl", "zh", "ja"] as const;
const NEW_LANGS = ["de", "fr", "es", "it", "pl", "zh", "ja"] as const;
const HTML_LANG: Record<(typeof LANGS)[number], string> = {
  is: "is",
  en: "en",
  de: "de",
  fr: "fr",
  es: "es",
  it: "it",
  pl: "pl",
  zh: "zh-Hans",
  ja: "ja",
};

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
  "Italienisch Küche",
  "Cuisine italien",
  "Cocina italiano",
  "Kuchnia włoskie",
  "Alla þriðjudaga",
  "Alla daga",
  "Alla sunnudaga",
  "Tillaga: byrja",
  "Kvöldið þitt",
  "Hugmyndir fyrir kvöldið",
  "og 2 fleiri",
  "Restaurant page",
  "Capital region",
  "Westfjords",
  "opens in a new tab",
  "opnast í nýjum flipa",
  "Höfuðborgarsvæðið",
  "Nuit après",
  "filtre actifs",
  "evento próximos",
];

function prefix(lang: (typeof LANGS)[number], path: string) {
  if (lang === "is") return path;
  return path === "/" ? `/${lang}` : `/${lang}${path}`;
}

test.describe("html lang on the first byte", () => {
  for (const lang of LANGS) {
    test(`${lang} raw HTML carries the page language`, async ({ request }) => {
      const paths = ["/", "/events", "/food-and-drink", "/festivals", "/venues"];
      for (const path of paths) {
        const url = prefix(lang, lang === "is" ? path.replace("/events", "/vidburdir").replace("/food-and-drink", "/matur-og-drykkur").replace("/festivals", "/hatidir").replace("/venues", "/stadir") : path);
        const response = await request.get(url);
        expect(response.ok(), url).toBeTruthy();
        const html = await response.text();
        expect(html, url).toMatch(new RegExp(`<html[^>]*\\slang="${HTML_LANG[lang]}"`));
      }
      const home = await request.get(prefix(lang, "/"));
      const homeHtml = await home.text();
      const plan = homeHtml.match(lang === "is" ? /href="(\/kvoldid-thitt\/[^"?]+)"/ : new RegExp(`href="(/${lang}/your-evening/[^"?]+)"`));
      expect(plan, `${lang} home links to an evening plan`).toBeTruthy();
      const planResponse = await request.get(plan![1]!);
      expect(planResponse.ok(), plan![1]).toBeTruthy();
      const planHtml = await planResponse.text();
      expect(planHtml, plan![1]).toMatch(new RegExp(`<html[^>]*\\slang="${HTML_LANG[lang]}"`));
    });
  }
});

test.describe("translated pages", () => {
  for (const lang of NEW_LANGS) {
    test(`${lang} key pages do not show leftover Icelandic or English UI`, async ({ page }) => {
      test.setTimeout(120_000);
      const home = await page.goto(`/${lang}`);
      expect(home?.ok()).toBeTruthy();
      const eventHref = await page.locator(`a[href*="/${lang}/events/"]`).first().getAttribute("href");
      await page.goto(`/${lang}/venues`);
      const venueHref = await page.locator(`a[href*="/${lang}/venues/"]`).first().getAttribute("href", { timeout: 5000 }).catch(() => null);
      const paths = ["/", "/events", "/events?region=hofudborgarsvaedid", "/food-and-drink", "/festivals", "/venues", "/ideas"];
      if (eventHref) paths.push(new URL(eventHref, "http://localhost:3000").pathname);
      if (venueHref) paths.push(new URL(venueHref, "http://localhost:3000").pathname);
      paths.push("/festivals/iceland-airwaves-2026");
      if (eventHref) {
        const slug = eventHref.split("/").filter(Boolean).at(-1);
        if (slug) paths.push(`/your-evening/${slug}`);
      }

      for (const path of paths) {
        const url = path === "/" ? `/${lang}` : path.startsWith(`/${lang}/`) ? path : `/${lang}${path}`;
        const response = await page.goto(url);
        if (path.startsWith("/festivals/") || path.startsWith("/your-evening/") || path.startsWith("/events/") || path.startsWith("/venues/")) {
          if (!response?.ok()) continue;
        } else {
          expect(response?.ok(), url).toBeTruthy();
        }
        const main = await page.locator("body").innerText();
        // Source titles and descriptions stay in their own language. Drop the main heading before the scan.
        const heading = (await page.locator("h1").allInnerTexts()).join("\n");
        const text = heading ? main.replace(heading, "") : main;
        for (const word of FORBIDDEN) {
          expect(text, `${url} contains ${word}`).not.toContain(word);
        }
      }
    });
  }

  test("the language menu shows all nine languages at 390 without scrolling", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/de");
    await page.getByRole("button", { name: /Sprache|language|Velja tungumál|Choisir/i }).click();
    const menu = page.locator("ul").filter({ hasText: "日本語" });
    await expect(menu).toBeVisible();
    const box = await menu.boundingBox();
    expect(box).toBeTruthy();
    expect(box!.height).toBeLessThanOrEqual(844);
    for (const name of ["Íslenska", "English", "Deutsch", "Français", "Español", "Italiano", "Polski", "简体中文", "日本語"]) {
      const item = menu.getByRole("link", { name });
      await expect(item).toBeVisible();
      const itemBox = await item.boundingBox();
      expect(itemBox?.height ?? 0).toBeGreaterThanOrEqual(48);
    }
    const scroll = await menu.evaluate((node) => node.scrollHeight - node.clientHeight);
    expect(scroll).toBeLessThanOrEqual(1);
  });

  for (const path of ["/", "/de", "/ja"] as const) {
    test(`the open language menu stays inside a 390 px screen on ${path}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(path);
      await page.locator('button[aria-haspopup="true"]').click();
      const menu = page.locator('ul[id]').filter({ hasText: "日本語" });
      await expect(menu).toBeVisible();
      const box = await menu.boundingBox();
      expect(box, path).toBeTruthy();
      expect(box!.x, path).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width, path).toBeLessThanOrEqual(390);
      for (const name of ["Íslenska", "English", "Deutsch", "Français", "Español", "Italiano", "Polski", "简体中文", "日本語"]) {
        const itemBox = await menu.getByRole("link", { name }).boundingBox();
        expect(itemBox, `${path} ${name}`).toBeTruthy();
        expect(itemBox!.x, `${path} ${name}`).toBeGreaterThanOrEqual(0);
        expect(itemBox!.x + itemBox!.width, `${path} ${name}`).toBeLessThanOrEqual(390);
        expect(itemBox!.height, `${path} ${name}`).toBeGreaterThanOrEqual(48);
      }
    });
  }
});
