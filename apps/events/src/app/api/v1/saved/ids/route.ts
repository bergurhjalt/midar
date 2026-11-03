import { ok } from "@/server/api";
import { listSavedIds } from "@/server/data/saved";
import { readDeviceId } from "@/server/device";

/** The device's saved event ids. Always 200; an unknown device simply has none. */
export async function GET() {
  const id = await readDeviceId();
  return ok(id ? await listSavedIds(id) : []);
}
