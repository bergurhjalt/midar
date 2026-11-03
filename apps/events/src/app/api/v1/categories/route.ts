import { ok, PUBLIC_CACHE } from "@/server/api";
import { listCategories } from "@/server/data/places";

export async function GET() {
  return ok(await listCategories(), { cache: PUBLIC_CACHE });
}
