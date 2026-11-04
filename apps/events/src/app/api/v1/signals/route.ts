import { z } from "zod";
import { fail, noContent, parseBody } from "@/server/api";
import { readDeviceId } from "@/server/device";
import { isBot, recordSignal, visitorKey } from "@/server/signals";

/**
 * POST { eventId, kind: "view" | "ticket_click" } from the event page (navigator.sendBeacon).
 * Counts one per visitor per day per kind; see server/signals.ts for what is (not) stored.
 * Saves are counted from saved_events, not here.
 */
const body = z.object({ eventId: z.uuid(), kind: z.enum(["view", "ticket_click"]) }).strict();

export async function POST(request: Request) {
  const ua = request.headers.get("user-agent");
  if (isBot(ua) || request.headers.get("sec-purpose")?.includes("prefetch")) return noContent();
  const parsed = await parseBody(body, request);
  if (!parsed.ok) return parsed.response;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip");
  const day = new Date().toISOString().slice(0, 10);
  try {
    const visitor = visitorKey({ deviceId: await readDeviceId(), ip, ua }, day);
    const ok = await recordSignal(parsed.value.eventId, parsed.value.kind, visitor, day);
    return ok ? noContent() : fail(404, "not_found", "Viðburður fannst ekki.");
  } catch {
    // Counting must never break the page.
    return noContent();
  }
}
