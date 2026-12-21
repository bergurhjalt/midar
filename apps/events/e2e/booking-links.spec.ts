import { expect, test } from "@playwright/test";

test("book-a-table links resolve to a booking page", async ({ page, request }) => {
  test.setTimeout(120_000);
  const hrefs = new Set<string>();
  for (const route of ["/hugmyndir", "/matur-og-drykkur"]) {
    await page.goto(route);
    for (const href of await page.getByRole("link", { name: /^(Bóka borð|Book a table)$/ }).evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href))) {
      hrefs.add(href);
    }
  }
  expect(hrefs.size).toBeGreaterThan(0);
  const bad: string[] = [];
  for (const href of hrefs) {
    const response = await request.get(href, { maxRedirects: 5 });
    const status = response.status();
    if (status >= 400) bad.push(`${status} ${href}`);
    const host = new URL(href).hostname.replace(/^www\./, "");
    const path = new URL(href).pathname;
    const booking = host === "dineout.is" || host.endsWith(".dineout.is") || /\/(book|booking|reserve|reservation|panta|bord|borð)(\/|$)/i.test(path);
    if (!booking) bad.push(`not a booking page ${href}`);
  }
  expect(bad).toEqual([]);
});
