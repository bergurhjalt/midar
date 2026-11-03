import { z } from "zod";
import { fail, ok, parseBody } from "@/server/api";
import { listSavedEvents, saveEvent } from "@/server/data/saved";
import { ensureDeviceId, readDeviceId } from "@/server/device";

export async function GET() {
  const id = await readDeviceId();
  return ok(id ? await listSavedEvents(id) : []);
}

const body = z.object({ eventId: z.uuid() }).strict();

/** Save an event for this device; sets the `midar_device` cookie on first use. Idempotent. */
export async function POST(request: Request) {
  const b = await parseBody(body, request);
  if (!b.ok) return b.response;
  const deviceId = await ensureDeviceId();
  const saved = await saveEvent(deviceId, b.value.eventId);
  if (!saved) return fail(404, "not_found", "Viðburður fannst ekki.");
  return ok({ eventId: b.value.eventId, saved: true }, { status: 201 });
}
