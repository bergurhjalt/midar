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
