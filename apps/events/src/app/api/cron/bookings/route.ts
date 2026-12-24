import type { NextRequest } from "next/server";
import bookingSnapshot from "@/data/booking-restaurants.json";
import { barsCafesSnapshot } from "@/lib/bars-cafes";
import { restaurantSnapshot } from "@/lib/restaurants";
import { cronGuard } from "@/server/cron";
import { lastChecked, probeLink, recordCheck } from "@/server/link-check";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Stop starting new checks after this, so the response is out well inside maxDuration. */
const BUDGET_MS = 240_000;
/** Politeness between requests. */
const PAUSE_MS = 1000;

/**
 * Weekly recheck of the restaurant booking links. Each answer is stored in link_checks (the deployed
 * filesystem is read-only, so the snapshot file is never written). Links are checked oldest first
 * while the budget lasts; the rest are checked on the next run.
 */
export async function GET(req: NextRequest) {
  const denied = cronGuard(req);
  if (denied) return denied;
  const started = Date.now();
  const checked = await lastChecked("booking");
  const urls = [...new Set((bookingSnapshot as { places: { bookingUrl: string }[] }).places.map((p) => p.bookingUrl).filter(Boolean))].sort(
    (a, b) => (checked.get(a) ?? 0) - (checked.get(b) ?? 0),
  );
  const dead: string[] = [];
  let done = 0;
  for (const url of urls) {
    if (Date.now() - started > BUDGET_MS) break;
    const probe = await probeLink(url, { redirect: "manual" });
    await recordCheck("booking", url, probe);
    if (!probe.ok) dead.push(url);
    done++;
    await new Promise((r) => setTimeout(r, PAUSE_MS));
  }
  const websites = [
    ...new Set(
      [...restaurantSnapshot.places.map((place) => place.website), ...barsCafesSnapshot.places.map((place) => place.website)].filter((url): url is string => Boolean(url?.startsWith("https://"))),
    ),
  ].sort((a, b) => (checked.get(a) ?? 0) - (checked.get(b) ?? 0));
  const deadSites: string[] = [];
  let sites = 0;
  const siteChecked = await lastChecked("website");
  websites.sort((a, b) => (siteChecked.get(a) ?? 0) - (siteChecked.get(b) ?? 0));
  for (const url of websites) {
    if (Date.now() - started > BUDGET_MS) break;
    const probe = await probeLink(url, { redirect: "manual" });
    await recordCheck("website", url, probe);
    if (probe.status === 404 || probe.status === 410) {
      deadSites.push(url);
      console.error(`website 404: ${url}`);
    }
    sites++;
    await new Promise((r) => setTimeout(r, PAUSE_MS));
  }
  return Response.json({ ok: true, checked: done, remaining: urls.length - done, dead, websitesChecked: sites, deadSites }, { headers: { "cache-control": "no-store" } });
}
