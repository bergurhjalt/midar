import { expect, test, type Page } from "@playwright/test";

async function firstEventPath(page: Page): Promise<string> {
  await page.goto("/vidburdir");
  const href = await page.locator('a[href^="/vidburdir/"]').first().getAttribute("href");
  if (!href) throw new Error("no event link on /vidburdir");
  return href;
}

test("plan the evening from an event at 390 px, swap dinner, and share the same plan", async ({ page, browser }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const eventPath = await firstEventPath(page);
  await page.goto(eventPath);
  await page.getByRole("link", { name: "Skipuleggja kvöldið" }).click();
  await expect(page.getByRole("heading", { name: "Kvöldið þitt" })).toBeVisible();
  await expect(page.getByText("Viðburðurinn", { exact: true })).toBeVisible();
  const swap = page.getByRole("link", { name: "Skipta" }).first();
  if (await swap.count()) {
    const before = page.url();
    await swap.click();
    await expect(page).not.toHaveURL(before);
    expect(page.url()).toMatch(/[?&]matur=/);
  }
  const shared = page.url();
  const other = await browser.newContext();
  const sharedPage = await other.newPage();
  await sharedPage.goto(shared);
  await expect(sharedPage.getByRole("heading", { name: "Kvöldið þitt" })).toBeVisible();
  const dinner = page.getByRole("heading", { level: 2 }).first();
  await expect(sharedPage.getByRole("heading", { level: 2 }).first()).toHaveText((await dinner.textContent()) ?? "");
  await other.close();
});

test("English evening route works", async ({ page }) => {
  await page.goto("/vidburdir");
  const href = await page.locator('a[href^="/vidburdir/"]').first().getAttribute("href");
  const slug = href?.split("/").pop();
  await page.goto(`/en/your-evening/${slug}`);
  await expect(page.getByRole("heading", { name: "Your evening" })).toBeVisible();
});

test("evening OG image returns png", async ({ request, page }) => {
  await page.goto("/vidburdir");
  const href = await page.locator('a[href^="/vidburdir/"]').first().getAttribute("href");
  const slug = href?.split("/").pop();
  await page.goto(`/kvoldid-thitt/${slug}`);
  const og = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(og).toBeTruthy();
  const response = await request.get(og!);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"] ?? "").toContain("image/png");
});

test("unknown evening slug returns 404", async ({ request }) => {
  const response = await request.get("/kvoldid-thitt/this-event-does-not-exist-xyz");
  expect(response.status()).toBe(404);
});

test("plan query variants use the plan title with the brand once", async ({ page }) => {
  await page.goto("/vidburdir");
  const href = await page.locator('a[href^="/vidburdir/"]').first().getAttribute("href");
  const slug = href?.split("/").pop();
  await page.goto(`/kvoldid-thitt/${slug}`);
  const base = await page.title();
  expect(base).toMatch(/kvöldið þitt/);
  expect(base.endsWith(" · miðar")).toBeTruthy();
  expect(base).not.toContain("Allir viðburðir á Íslandi");
  for (const query of ["dagur=2026-12-24", "byrjar=19:00", "syning=2026-12-24T20:00:00.000Z"]) {
    await page.goto(`/kvoldid-thitt/${slug}?${query}`);
    const title = await page.title();
    expect(title).toBe(base);
    expect(title).not.toBe("miðar · Allir viðburðir á Íslandi · miðar");
  }
});

test("dinner booking stays fully visible above the sticky bar at 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const eventPath = await firstEventPath(page);
  const slug = eventPath.split("/").pop();
  await page.goto(`/kvoldid-thitt/${slug}`);
  const book = page.getByRole("link", { name: /Panta borð/ }).first();
  await expect(book).toBeVisible();
  await book.scrollIntoViewIfNeeded();
  const button = await book.boundingBox();
  const bar = await page.locator("[data-plan-bar]").boundingBox();
  expect(button).toBeTruthy();
  expect(bar).toBeTruthy();
  expect(button!.y + button!.height).toBeLessThanOrEqual(bar!.y + 1);
  await expect(book).toBeEnabled();
  const hit = await page.evaluate(({ x, y }) => {
    const node = document.elementFromPoint(x, y);
    return node?.closest("a")?.textContent ?? "";
  }, { x: button!.x + button!.width / 2, y: button!.y + button!.height / 2 });
  expect(hit).toMatch(/Panta borð/);
});

test("plan pages show 24-hour times and no AM or PM", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const eventPath = await firstEventPath(page);
  const slug = eventPath.split("/").pop();
  await page.goto(`/kvoldid-thitt/${slug}`);
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/\bAM\b|\bPM\b/);
  await expect(page.locator('input[type="time"]')).toHaveCount(0);
});

test("robots.txt keeps crawlers off plan swap URLs", async ({ request }) => {
  const response = await request.get("/robots.txt");
  expect(response.status()).toBe(200);
  const body = await response.text();
  expect(body).toContain("Disallow: /*?*matur=");
  expect(body).toContain("Disallow: /*?*eftir=");
});

test("a plan with no nearby restaurant shows the helpful message", async ({ page }) => {
  const url = process.env.DATABASE_URL ?? "";
  test.skip(!/@(127\.0\.0\.1|localhost)(:\d+)?\//.test(url), "needs a local database to place a fixture venue with no nearby restaurants");
  const { Client } = await import("pg");
  const client = new Client({ connectionString: url });
  await client.connect();
  const slug = "e2e-fjarlaegur-vidburdur";
  try {
    await client.query("delete from events where slug = $1", [slug]);
    await client.query("delete from venues where slug = $1", ["e2e-fjarlaegur-stadur"]);
    const venue = await client.query<{ id: string }>(
      "insert into venues (name, slug, city, lat, lng) values ($1, $2, $3, $4, $5) returning id",
      ["E2E fjallaskáli", "e2e-fjarlaegur-stadur", "Hálendi", 64.8, -18.5],
    );
    const event = await client.query<{ id: string }>(
      "insert into events (title, slug, venue_id, kind, is_seed) values ($1, $2, $3, 'event', false) returning id",
      ["E2E fjarlægur viðburður", slug, venue.rows[0]!.id],
    );
    await client.query("insert into event_occurrences (event_id, starts_at, ends_at) values ($1, now() + interval '2 days', now() + interval '2 days 2 hours')", [event.rows[0]!.id]);
    await page.goto(`/kvoldid-thitt/${slug}`);
    await expect(page.getByText("Við fundum engan veitingastað með borðabókun í göngufæri")).toBeVisible();
    await expect(page.locator("main").getByRole("link", { name: "Matur og drykkur" }).first()).toBeVisible();
  } finally {
    await client.query("delete from events where slug = $1", [slug]);
    await client.query("delete from venues where slug = $1", ["e2e-fjarlaegur-stadur"]);
    await client.end();
  }
});
