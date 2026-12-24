import { expect, test } from "@playwright/test";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";

test("Jóladagskrá Seyðisfjarðar 2026 shows an unconfirmed time, not 00:00", async ({ page }) => {
  await page.goto(`${BASE}/vidburdir/joladagskra-seydisfjardar-2026-c687d9`);
  await expect(page.getByText("Tími ÓSTAÐFEST").first()).toBeVisible();
  await expect(page.locator("main")).not.toContainText("kl. 00:00");
  const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(ld ?? "").not.toMatch(/"startDate":"[^"]*T00:00:00/);
});

test("English More stays fully visible at 1440 px", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE}/en`);
  const more = page.getByRole("button", { name: "More" });
  await expect(more).toBeVisible();
  const box = await more.evaluate((el) => ({ text: el.textContent, scroll: el.scrollWidth, client: el.clientWidth }));
  expect(box.text).toBe("More");
  expect(box.scroll).toBeLessThanOrEqual(box.client + 1);
});

test("2Guys English JSON-LD omits the location count", async ({ request }) => {
  const response = await request.get(`${BASE}/en/food-and-drink/2guys-2-stadsetningar`);
  expect(response.status()).toBe(200);
  const body = await response.text();
  const block = body.match(/application\/ld\+json">(\[[\s\S]*?\])<\/script>/)?.[1] ?? "";
  expect(block).toContain("2Guys");
  expect(block).not.toContain("staðsetningar");
  expect(block).not.toContain("streetAddress");
});
