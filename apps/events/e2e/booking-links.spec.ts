import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const booking = JSON.parse(readFileSync(new URL("../src/data/booking-restaurants.json", import.meta.url), "utf8")) as { places: { bookingUrl: string }[] };

test("book-a-table links resolve to a booking page", async ({ page, request }) => {
  test.setTimeout(300_000);
  const hrefs = new Set<string>();
  for (const route of ["/hugmyndir", "/matur-og-drykkur"]) {
    await page.goto(route);
    for (const href of await page.getByRole("link", { name: /^(Bóka borð|Skoða laus borð hjá (Dineout|Noona)|Book a table|Check table availability on (Dineout|Noona))( \(opnast í nýjum flipa\)| \(opens in a new tab\))?$/ }).evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href))) {
      hrefs.add(href);
    }
  }
  expect(hrefs.size).toBeGreaterThan(0);
  for (const place of booking.places) hrefs.add(place.bookingUrl);
  const bad: string[] = [];
  for (const href of hrefs) {
    const response = await request.get(href, { maxRedirects: 5 });
    const status = response.status();
    if (status >= 400) bad.push(`${status} ${href}`);
    const host = new URL(href).hostname.replace(/^www\./, "");
    const path = new URL(href).pathname;
    const booking = host === "dineout.is" || host.endsWith(".dineout.is") || host === "noona.is" || host.endsWith(".noona.is") || /\/(book|booking|reserve|reservation|panta|bord|borð)(\/|$)/i.test(path);
    if (!booking) bad.push(`not a booking page ${href}`);
  }
  expect(bad).toEqual([]);
});
