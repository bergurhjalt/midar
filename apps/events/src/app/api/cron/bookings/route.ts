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
/** Gap between checks on the same host. */
const PAUSE_MS = 500;
/** At most this many checks in flight for one host. */
const PER_HOST = 2;

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/** HEAD, then GET when HEAD fails. At most two checks per host, with 500 ms between them. */
async function checkUrls(urls: string[], kind: "booking" | "website", started: number): Promise<{ done: number; dead: string[] }> {
  const queues = new Map<string, string[]>();
  for (const url of urls) {
    const host = hostOf(url);
    const list = queues.get(host) ?? [];
    list.push(url);
    queues.set(host, list);
  }
  const dead: string[] = [];
  let done = 0;
  await Promise.all(
    [...queues.values()].map(async (list) => {
      let index = 0;
      const worker = async () => {
        while (index < list.length && Date.now() - started <= BUDGET_MS) {
          const url = list[index++]!;
          const probe = await probeLink(url, { redirect: "manual" });
          await recordCheck(kind, url, probe);
          if (!probe.ok) dead.push(url);
          if (kind === "website" && (probe.status === 404 || probe.status === 410 || probe.status === 0)) console.error(`website check failed: ${url} ${probe.status}`);
          done++;
          await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
        }
      };
      await Promise.all(Array.from({ length: Math.min(PER_HOST, list.length) }, () => worker()));
    }),
  );
  return { done, dead };
}

/**
 * Recheck of restaurant booking links and place websites. Each answer is stored in link_checks.
 * Links are checked oldest first while the budget lasts. The page never probes a link while rendering.
 */
export async function GET(req: NextRequest) {
  const denied = cronGuard(req);
  if (denied) return denied;
  const started = Date.now();
  const checked = await lastChecked("booking");
  const urls = [...new Set((bookingSnapshot as { places: { bookingUrl: string }[] }).places.map((p) => p.bookingUrl).filter(Boolean))].sort(
    (a, b) => (checked.get(a) ?? 0) - (checked.get(b) ?? 0),
  );
  const booking = await checkUrls(urls, "booking", started);
  const siteChecked = await lastChecked("website");
  const websites = [
    ...new Set(
      [...restaurantSnapshot.places.map((place) => place.website), ...barsCafesSnapshot.places.map((place) => place.website)].filter((url): url is string => Boolean(url?.startsWith("https://"))),
    ),
  ].sort((a, b) => (siteChecked.get(a) ?? 0) - (siteChecked.get(b) ?? 0));
  const sites = await checkUrls(websites, "website", started);
  return Response.json(
    { ok: true, checked: booking.done, remaining: urls.length - booking.done, dead: booking.dead, websitesChecked: sites.done, deadSites: sites.dead },
    { headers: { "cache-control": "no-store" } },
  );
}
