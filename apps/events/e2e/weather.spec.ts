import { expect, test } from "@playwright/test";

test("home shows the rain line and indoor picks first with a wet fixture", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?vedur=wet");
  await expect(page.getByText("Rigning í kvöld: inni fyrst")).toBeVisible();
  await expect(page.getByText(/Veðurspá: Veðurstofa Íslands/)).toBeVisible();
  await expect(page.locator("[data-aurora]")).toHaveCount(0);
});

test("aurora banner appears only under the rule", async ({ page }) => {
  await page.goto("/?vedur=aurora");
  await expect(page.getByRole("heading", { name: "Norðurljós í kvöld" })).toBeVisible();
  await expect(page.getByText(/Virkni 5 af 9/)).toBeVisible();
  await page.goto("/?vedur=clear");
  await expect(page.locator("[data-aurora]")).toHaveCount(0);
});

test("weather block does not shift the layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const cls = await page.evaluate(() => {
    return new Promise<number>((resolve) => {
      let value = 0;
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & { value?: number; hadRecentInput?: boolean };
          if (!shift.hadRecentInput) value += shift.value ?? 0;
        }
      });
      observer.observe({ type: "layout-shift", buffered: true });
      setTimeout(() => {
        observer.disconnect();
        resolve(value);
      }, 1500);
    });
  });
  expect(cls).toBeLessThanOrEqual(0.1);
});

test("home still renders when the weather service fails", async ({ page }) => {
  await page.goto("/?vedur=fail");
  await expect(page.locator("#hero-title")).toBeVisible();
  await expect(page.getByText("Rigning í kvöld: inni fyrst")).toHaveCount(0);
  await expect(page.locator("[data-aurora]")).toHaveCount(0);
  await expect(page.locator("main")).toBeVisible();
});

test("English home shows the weather credit", async ({ page }) => {
  await page.goto("/en?vedur=wet");
  await expect(page.getByText("Rain tonight: indoor picks first")).toBeVisible();
  await expect(page.getByText(/Forecast: Icelandic Met Office/)).toBeVisible();
});

test("Westfjords daylight uses Ísafjörður, not Reykjavík", async ({ page }) => {
  await page.goto("/?svaedi=vestfirdir");
  await expect(page.getByText(/Birta í dag \(Ísafjörður\)/)).toBeVisible();
  await expect(page.getByText(/Birta í dag \(Reykjavík\)/)).toHaveCount(0);
});
