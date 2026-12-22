import { z } from "zod";
import { fail, ok, parseBody } from "@/server/api";
import { listSavedEvents, saveEvent } from "@/server/data/saved";
import { ensureDeviceId, readDeviceId } from "@/server/device";
import { SAVED_FLAG_COOKIE, SAVED_FLAG_MAX_AGE } from "@/lib/saved-flag";
import { cookies } from "next/headers";

export async function GET() {
  const id = await readDeviceId();
  return ok(id ? await listSavedEvents(id) : []);
}

const body = z.object({ eventId: z.uuid() }).strict();

/** Save an event for this device; sets the `midar_device` cookie on first use and the `midar_saved` flag. Idempotent. */
export async function POST(request: Request) {
  const b = await parseBody(body, request);
  if (!b.ok) return b.response;
  const deviceId = await ensureDeviceId();
  const saved = await saveEvent(deviceId, b.value.eventId);
  if (!saved) return fail(404, "not_found", "Viðburður fannst ekki.");
  // Readable flag so the next page load asks for the saved ids (components/saved.tsx).
  (await cookies()).set(SAVED_FLAG_COOKIE, "1", { path: "/", sameSite: "lax", maxAge: SAVED_FLAG_MAX_AGE, secure: process.env.NODE_ENV === "production" });
  return ok({ eventId: b.value.eventId, saved: true }, { status: 201 });
}
