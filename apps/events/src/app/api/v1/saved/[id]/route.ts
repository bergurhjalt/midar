import { z } from "zod";
import { fail, noContent } from "@/server/api";
import { unsaveEvent } from "@/server/data/saved";
import { readDeviceId } from "@/server/device";

/** Remove a saved event. 204 whether or not it was saved. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return fail(400, "invalid_id", "Ógilt auðkenni.");
  const deviceId = await readDeviceId();
  if (deviceId) await unsaveEvent(deviceId, id.data);
  return noContent();
}
