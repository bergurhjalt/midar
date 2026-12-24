import { expect, test } from "@playwright/test";

test("hero is not covered by the sticky header and categories are not duplicated", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://localhost:3000/");
  await expect(page.locator("header")).toBeVisible();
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
      for (const el of card.querySelectorAll("p, h2, h3, span, li, a")) {
        if (!(el instanceof HTMLElement)) continue;
        if (el.closest(".sr-only") || el.classList.contains("sr-only")) continue;
        if (el.scrollWidth > el.clientWidth + 1) bad.push((el.textContent ?? "").trim().slice(0, 80));
      }
    }
    return bad;
  });
  expect(clipped).toEqual([]);
});

const ROUTES = [
  "/",
  "/hugmyndir",
  "/matur-og-drykkur",
  "/tonlist",
  "/bio",
  "/gisting",
  "/salir",
  "/gjafabref",
  "/spjall",
  "/leit",
  "/stadir/harpa",
  "/matur-og-drykkur/101-bistro-reykjavik",
  "/sidasti-sens",
  "/en",
  "/en/ideas",
  "/en/matur-og-drykkur",
  "/en/tonlist",
  "/en/bio",
  "/en/gisting",
  "/en/salir",
  "/en/gjafabref",
  "/en/spjall",
  "/en/leit",
  "/en/stadir/harpa",
  "/en/matur-og-drykkur/101-bistro-reykjavik",
  "/en/last-chance",
];

test("public routes do not clip text at 390", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ROUTES) {
    await page.goto(route);
    const clipped = await page.evaluate(() => {
      const bad: string[] = [];
      for (const el of document.querySelectorAll("main p, main h1, main h2, main h3, main span, main a, main li, main button")) {
        if (!(el instanceof HTMLElement)) continue;
        if (el.closest(".sr-only") || el.classList.contains("sr-only")) continue;
        if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) bad.push((el.textContent ?? "").trim().slice(0, 60));
      }
      return bad;
    });
    expect(clipped, route).toEqual([]);
  }
});

test("public routes avoid forbidden words and long dashes", async ({ page }) => {
  for (const route of ROUTES) {
    await page.goto(route);
    const text = await page.locator("body").innerText();
    expect(text, route).not.toMatch(/ókeypis|frítt|\bfree\b|—/i);
  }
});

test("internal links on the main routes do not 404", async ({ page, request }) => {
  test.setTimeout(360_000);
  const hrefs = new Set<string>();
  for (const route of ROUTES) {
    await page.goto(route);
    for (const href of await page.locator("a[href]").evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""))) {
      if (href.startsWith("/") && !href.startsWith("//")) hrefs.add(href.split("#")[0]!);
    }
  }
  const bad: string[] = [];
  for (const href of hrefs) {
    const response = await request.get(href, { maxRedirects: 5 });
    if (response.status() >= 400) bad.push(`${response.status()} ${href}`);
  }
  expect(bad).toEqual([]);
});

test("listing cards show a picture or the designed poster", async ({ page }) => {
  for (const route of ["/", "/bio", "/tonlist", "/hugmyndir"]) {
    await page.goto(route);
    const missing = await page.locator("main article").evaluateAll((cards) =>
      cards.filter((card) => !card.querySelector("img") && !card.querySelector(".print")).map((card) => (card.textContent ?? "").trim().slice(0, 40)),
    );
    expect(missing, route).toEqual([]);
  }
});

test("old English URLs redirect to the English slug", async ({ request }) => {
  const pairs: [string, string][] = [
    ["/en/matur-og-drykkur", "/en/food-and-drink"],
    ["/en/tonlist", "/en/music"],
    ["/en/bio", "/en/cinema"],
    ["/en/gisting", "/en/stays"],
    ["/en/stadir", "/en/venues"],
    ["/en/gjafabref", "/en/gift-cards"],
    ["/en/leit", "/en/search"],
    ["/en/spjall", "/en/chat"],
    ["/en/vidburdir", "/en/events"],
  ];
  for (const [from, to] of pairs) {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status(), from).toBe(308);
    expect(response.headers().location ?? "", from).toContain(to ?? "");
  }
});

test("English food cards credit photos in English", async ({ page }) => {
  await page.goto("/en/matur-og-drykkur");
  await expect(page.locator("main")).toContainText("Photo:");
  const text = await page.locator("main").innerText();
  expect(text).toContain("Photo:");
  expect(text).not.toContain("Mynd:");
});

const LONG_TITLE_EVENTS = [
  "/vidburdir/aramotakoronusmidja-1b212c",
  "/vidburdir/1-3-songskemmtun-saumur-lo-og-thvottaleidbeiningar-94b281",
  "/vidburdir/skilabodaskjodan-fcb997",
  "/vidburdir/valdimar-aramotatonleikar-7bf5f3",
  "/en/vidburdir/aramotakoronusmidja-1b212c",
  "/en/vidburdir/1-3-songskemmtun-saumur-lo-og-thvottaleidbeiningar-94b281",
  "/en/vidburdir/skilabodaskjodan-fcb997",
  "/en/vidburdir/valdimar-aramotatonleikar-7bf5f3",
];

test("sample pages do not scroll sideways at 390", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of [...ROUTES, ...LONG_TITLE_EVENTS]) {
    const response = await page.goto(route);
    expect(response?.status(), route).toBeLessThan(400);
    const width = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth));
    expect(width, route).toBeLessThanOrEqual(390);
  }
});

test("home cards do not repeat the same title on the same day", async ({ page }) => {
  await page.goto("http://localhost:3000/");
  const titles = await page.locator("main article h2, main article h3").allTextContents();
  const keys = titles.map((title) => title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("is").replace(/[^a-z0-9]+/gi, " ").trim()).filter(Boolean);
  expect(keys.length).toBeGreaterThan(0);
  expect(new Set(keys).size).toBe(keys.length);
});
