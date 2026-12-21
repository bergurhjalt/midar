import { expect, test } from "@playwright/test";

test("hero is not covered by the sticky header and categories are not duplicated", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://localhost:3000/");
  const hero = page.locator("#hero-title");
  const header = page.locator("header");
  const heroBox = await hero.boundingBox();
  const headerBox = await header.boundingBox();
  expect(heroBox && headerBox && heroBox.y >= headerBox.y + headerBox.height - 1).toBeTruthy();
  await expect(page.getByRole("navigation", { name: /Flokkar|Categories/ })).toHaveCount(1);
  await expect(page.getByText(/Ókeypis|Frítt|\bFree\b/)).toHaveCount(0);
  const filterChip = page.getByRole("button", { name: /Síur|Filters/ });
  const chipBox = await filterChip.boundingBox();
  const headingBox = await page.locator("h1").boundingBox();
  expect(chipBox && headingBox && Math.abs(chipBox.x - headingBox.x) <= 1).toBeTruthy();
});

test("home card text is not clipped at 390", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://localhost:3000/");
  const clipped = await page.locator("main article").evaluateAll((cards) => {
    const bad: string[] = [];
    for (const card of cards) {
      for (const el of card.querySelectorAll("p, h3, span, li, a")) {
        if (!(el instanceof HTMLElement)) continue;
        if (el.closest(".sr-only") || el.classList.contains("sr-only")) continue;
        if (el.scrollWidth > el.clientWidth + 1) bad.push((el.textContent ?? "").trim().slice(0, 80));
      }
    }
    return bad;
  });
  expect(clipped).toEqual([]);
});

test("home cards do not repeat the same title on the same day", async ({ page }) => {
  await page.goto("http://localhost:3000/");
  const titles = await page.locator("main h3").allTextContents();
  const keys = titles.map((title) => title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("is").replace(/[^a-z0-9]+/gi, " ").trim()).filter(Boolean);
  expect(keys.length).toBeGreaterThan(0);
  expect(new Set(keys).size).toBe(keys.length);
});
