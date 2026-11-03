import { ok, PUBLIC_CACHE } from "@/server/api";
import { listVenues } from "@/server/data/places";

export async function GET() {
  return ok(await listVenues(), { cache: PUBLIC_CACHE });
}
