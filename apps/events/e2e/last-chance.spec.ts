import { expect, test, type Page } from "@playwright/test";

async function openLastChance(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(path.startsWith("/en") ? "Last chance" : "Síðasti séns");
  const empty = page.getByText(/Ekkert er að renna út næstu 7 daga|Nothing ends in the next 7 days/);
  const card = page.locator("[data-card=last-chance]").locator("visible=true").first();
  await expect(empty.or(card)).toBeVisible();
}

function visibleCards(page: Page) {
  return page.locator("[data-card=last-chance]").locator("visible=true");
}

test("last chance pages return 200 with the heading", async ({ page, request }) => {
  for (const path of ["/sidasti-sens", "/en/last-chance"]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    await openLastChance(page, path);
  }
});

test("the home rail links to the last chance page", async ({ page }) => {
  await page.goto("/");
  const rail = page.getByRole("heading", { name: "Síðasti séns" });
  if ((await rail.count()) === 0) {
    test.skip(true, "no last chance items in this database");
  }
  await expect(rail).toBeVisible();
  await page.locator("section[aria-labelledby='rail-sidasti-sens']").getByRole("link", { name: /Sjá allt/ }).click();
  await expect(page).toHaveURL(/\/sidasti-sens/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Síðasti séns");
});

test("every last chance card shows a reason label", async ({ page }) => {
  await openLastChance(page, "/sidasti-sens");
  const cards = visibleCards(page);
  const n = await cards.count();
  test.skip(n === 0, "no last chance items in this database");
  for (let i = 0; i < n; i++) {
    await expect(cards.nth(i).locator("[data-reason-label]")).toBeVisible();
    const text = (await cards.nth(i).locator("[data-reason-label]").innerText()).trim();
    expect(text.length).toBeGreaterThan(0);
  }
});

test("empty state text when a future clock has no items", async ({ page }) => {
  await openLastChance(page, "/sidasti-sens?nu=2099-01-01T12:00:00");
  await expect(page.getByText("Ekkert er að renna út næstu 7 daga. Skoðaðu hvað er í gangi í kvöld.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Í kvöld" })).toHaveAttribute("href", "/");
  await openLastChance(page, "/en/last-chance?nu=2099-01-01T12:00:00");
  await expect(page.getByText("Nothing ends in the next 7 days. See what is on tonight.")).toBeVisible();
});

test("no duplicate titles on the last chance page", async ({ page }) => {
  await openLastChance(page, "/sidasti-sens");
  const titles = await visibleCards(page).locator("h2").allTextContents();
  const trimmed = titles.map((title) => title.trim()).filter(Boolean);
  expect(new Set(trimmed).size).toBe(trimmed.length);
});
