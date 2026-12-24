import { expect, test } from "@playwright/test";

// The other specs run against localhost:3000; E2E_BASE_URL points this one at another server.
const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";

const UNKNOWN = [
  "/vidburdir/engin-slod-xyz",
  "/en/events/engin-slod-xyz",
  "/stadir/engin-slod-xyz",
  "/en/venues/engin-slod-xyz",
  "/bio/engin-slod-xyz",
  "/hatidir/engin-slod-xyz",
  "/matur-og-drykkur/engin-slod-xyz",
  "/en/food-and-drink/engin-slod-xyz",
  "/gisting/engin-slod-xyz",
  "/flokkar/engin-slod-xyz",
  "/vid-forum/enginslod",
];

test("an unknown detail slug answers a real 404, not a streamed 200", async ({ request }) => {
  const wrong: string[] = [];
  for (const path of UNKNOWN) {
    const response = await request.get(`${BASE}${path}`, { maxRedirects: 0 });
    if (response.status() !== 404) wrong.push(`${response.status()} ${path}`);
  }
  expect(wrong).toEqual([]);
});

test("the 404 page shows in the browser with status 404", async ({ page }) => {
  const response = await page.goto(`${BASE}/vidburdir/engin-slod-xyz`);
  expect(response?.status()).toBe(404);
  await expect(page.locator("h1")).toBeVisible();
});

test("a known event, venue and restaurant still answer 200", async ({ request }) => {
  const sitemap = await (await request.get(`${BASE}/sitemap.xml`)).text();
  const pick = (segment: string) => new RegExp(`<loc>[^<]*?(/${segment}/[^<]+)</loc>`).exec(sitemap)?.[1];
  const known = [pick("vidburdir"), pick("stadir"), pick("matur-og-drykkur"), pick("gisting")].filter((p): p is string => Boolean(p));
  expect(known.length).toBeGreaterThan(0);
  for (const path of known) {
    const response = await request.get(`${BASE}${path}`, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
  }
});

test("/is is not a second copy of the site", async ({ request }) => {
  for (const [from, to] of [
    ["/is", "/"],
    ["/is/vidburdir", "/vidburdir"],
  ]) {
    const response = await request.get(`${BASE}${from}`, { maxRedirects: 0 });
    expect(response.status(), from).toBe(308);
    expect(new URL(response.headers().location!, BASE).pathname, from).toBe(to);
  }
});
