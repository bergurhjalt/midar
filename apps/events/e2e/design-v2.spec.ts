import { expect, test } from "@playwright/test";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";

test("the booking button on a restaurant card links out", async ({ page }) => {
  await page.goto(`${BASE}/matur-og-drykkur`);
  const card = page.locator("[data-card=restaurant]").filter({ has: page.getByRole("link", { name: /Panta borð hjá/ }) }).first();
  const book = card.getByRole("link", { name: /Panta borð hjá/ });
  await expect(book).toBeVisible();
  await expect(book).toHaveAttribute("target", "_blank");
  await expect(book).toHaveAttribute("rel", /noopener/);
  const href = await book.getAttribute("href");
  expect(href).toMatch(/^https:\/\//);
  const title = card.locator("h3 a");
  await expect(title).toHaveAttribute("href", /\/matur-og-drykkur\//);
});

test("the sticky booking bar does not cover the last section at 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/matur-og-drykkur/2guys-2-stadsetningar`);
  const bar = page.getByRole("region", { name: /Borðapöntun hjá 2Guys/ });
  await expect(bar).toBeVisible();
  await expect(bar.getByText("2Guys", { exact: true })).toBeVisible();
  const book = bar.getByRole("link", { name: /Panta borð hjá 2Guys/ });
  await expect(book).toHaveAttribute("target", "_blank");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const lastNearby = page.locator("[data-nearby] li").last();
  await expect(lastNearby).toBeVisible();
  await lastNearby.scrollIntoViewIfNeeded();
  const lastBox = await lastNearby.boundingBox();
  const barBox = await bar.boundingBox();
  expect(lastBox && barBox && lastBox.y + lastBox.height <= barBox.y + 1).toBeTruthy();
  const credit = page.locator("main").getByRole("link", { name: /OpenStreetMap/ });
  await credit.scrollIntoViewIfNeeded();
  const creditBox = await credit.boundingBox();
  expect(creditBox && barBox && creditBox.y + creditBox.height <= barBox.y + 1).toBeTruthy();
  const footer = page.locator("footer");
  await footer.scrollIntoViewIfNeeded();
  const footerLink = footer.getByRole("link").first();
  const footerBox = await footerLink.boundingBox();
  expect(footerBox && barBox && footerBox.y >= 0 && footerBox.y + footerBox.height <= barBox.y + 1).toBeTruthy();
});

test("the tonight link on /matur-og-drykkur shows restaurants", async ({ page }) => {
  await page.goto(`${BASE}/matur-og-drykkur`);
  await page.locator('a[href="#stadir"]').first().click();
  await expect(page.locator("#stadir")).toBeVisible();
  await expect(page.locator("[data-card=restaurant]").first()).toBeVisible();
  await expect(page.getByText(/Ekkert birt par|No published restaurant/)).toHaveCount(0);
});

test("/hugmyndir falls back to the weekend or offers two ways forward", async ({ page }) => {
  await page.goto(`${BASE}/hugmyndir?hvenaer=ikvold`);
  const cards = page.locator("[data-card=plan]");
  const fallback = page.getByText(/Ekkert fannst í kvöld|Nothing fitted tonight/);
  const empty = page.getByRole("link", { name: /Annar dagur|Another day/ });
  const hasCards = (await cards.count()) > 0;
  const hasFallback = (await fallback.count()) > 0;
  const hasEmpty = (await empty.count()) > 0;
  expect(hasCards || hasEmpty).toBeTruthy();
  if (!hasCards) {
    await expect(page.getByRole("link", { name: /Önnur tegund|Another type/ })).toBeVisible();
  }
  if (hasFallback) await expect(cards.first()).toBeVisible();
});

test("the 410 page uses the site layout and status 410", async ({ page, request }) => {
  for (const gone of ["/matur-og-drykkur/allegade-10-frederiksberg-c", "/matur-og-drykkur/alouette-k-benhavn-s", "/matur-og-drykkur/formel-b-frederiksberg-c", "/matur-og-drykkur/smoke-bros-san-bartolome-de-tirajana"]) {
    const response = await request.get(`${BASE}${gone}`, { maxRedirects: 0 });
    expect(response.status(), gone).toBe(410);
    expect(response.headers()["x-robots-tag"] ?? "").toMatch(/noindex/);
    const body = await response.text();
    expect(body).not.toMatch(/deployment has been removed/i);
    expect(body).toMatch(/ekki lengur á listanum|no longer listed/);
  }
  await page.goto(`${BASE}/matur-og-drykkur/formel-b-frederiksberg-c`);
  await expect(page.locator("header")).toBeVisible();
  await expect(page.locator("footer")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/ekki lengur á listanum|no longer listed/);
  await expect(page.getByRole("link", { name: /forsíðu|front page/ })).toBeVisible();
});

test("submit forms use a 24-hour clock in an en-US browser", async ({ browser }) => {
  const context = await browser.newContext({ locale: "en-US" });
  const page = await context.newPage();
  for (const path of ["/senda-inn", "/en/submit"]) {
    await page.goto(`${BASE}${path}`);
    await expect(page.locator('input[type="time"]')).toHaveCount(0);
    await expect(page.locator('input[type="datetime-local"]')).toHaveCount(0);
    const text = await page.locator('form[enctype="multipart/form-data"]').first().innerText();
    expect(text).not.toMatch(/\bAM\b|\bPM\b/);
    await expect(page.getByLabel(/Klukkustund|Hour/).first()).toBeVisible();
  }
  await page.goto(`${BASE}/vidburdir`);
  const href = await page.locator('a[href^="/vidburdir/"]').first().getAttribute("href");
  const slug = href?.split("/").pop();
  await page.goto(`${BASE}/kvoldid-thitt/${slug}`);
  await expect(page.locator('input[type="time"]')).toHaveCount(0);
  expect(await page.locator("main").innerText()).not.toMatch(/\bAM\b|\bPM\b/);
  await context.close();
});

test("pages do not scroll sideways at 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/", "/matur-og-drykkur/fiskmarkadurinn-reykjavik", "/ithrottir", "/en/sports", "/tonlist"]) {
    await page.goto(`${BASE}${path}`);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width, path).toBeLessThanOrEqual(390);
  }
});

test("long event titles do not scroll sideways at 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const paths: string[] = [];
  for (const listing of ["/vidburdir", "/syningar", "/en/events"]) {
    await page.goto(`${BASE}${listing}`);
    const hrefs = await page.locator('a[href*="/vidburdir/"], a[href*="/events/"]').evaluateAll((links) =>
      links.map((link) => (link as HTMLAnchorElement).getAttribute("href") ?? "").filter(Boolean),
    );
    for (const href of hrefs) {
      const path = href.startsWith("http") ? new URL(href).pathname : href;
      if (!paths.includes(path)) paths.push(path);
    }
  }
  const long: string[] = [];
  for (const path of paths) {
    await page.goto(`${BASE}${path}`);
    const title = (await page.locator("h1.plakat").textContent()) ?? "";
    if (title.replace(/\s+/g, "").length >= 24 || title.split(/\s+/).some((word) => word.length >= 16)) long.push(path);
    if (long.length >= 3) break;
  }
  const chosen = long.length ? long : paths.slice(0, 3);
  test.skip(chosen.length === 0, "no event pages in this database");
  for (const path of chosen) {
    const response = await page.goto(`${BASE}${path}`);
    expect(response?.ok(), path).toBeTruthy();
    await expect(page.locator("h1.plakat")).toBeVisible();
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width, path).toBeLessThanOrEqual(390);
  }
});
