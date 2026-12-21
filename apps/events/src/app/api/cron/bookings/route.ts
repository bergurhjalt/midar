import { readFile, writeFile } from "node:fs/promises";
import type { NextRequest } from "next/server";
import { cronGuard } from "@/server/cron";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const FILE = new URL("../../../../data/booking-restaurants.json", import.meta.url);

/** Weekly recheck. A booking URL that does not return 200 or a redirect is dropped from the snapshot. */
export async function GET(req: NextRequest) {
  const denied = cronGuard(req);
  if (denied) return denied;
  const snapshot = JSON.parse(await readFile(FILE, "utf8")) as { extracted: string; places: { bookingUrl: string }[] };
  const kept = [];
  const dropped: string[] = [];
  for (const place of snapshot.places) {
    const res = await fetch(place.bookingUrl, { method: "GET", redirect: "manual", headers: { "user-agent": "midar-quality/1.0" } }).catch(() => null);
    const status = res?.status ?? 0;
    if (status >= 200 && status < 400) kept.push(place);
    else dropped.push(place.bookingUrl);
    await new Promise((r) => setTimeout(r, 1000));
  }
  try {
    await writeFile(FILE, JSON.stringify({ extracted: new Date().toISOString().slice(0, 10), places: kept }, null, 2));
  } catch {
    // The deployment filesystem may be read-only. The response still names the dead links.
  }
  return Response.json({ ok: true, kept: kept.length, dropped });
}
