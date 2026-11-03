import { slugParam } from "@/lib/filters";
import { fail, ok, PUBLIC_CACHE } from "@/server/api";
import { searchEvents } from "@/server/data/events";
import { getVenueBySlug } from "@/server/data/places";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = slugParam.safeParse((await params).slug);
  if (!slug.success) return fail(400, "invalid_slug", "Ógilt slug.");
  const venue = await getVenueBySlug(slug.data);
  if (!venue) return fail(404, "not_found", "Staður fannst ekki.");
  const upcoming = await searchEvents({ venue: slug.data, sort: "dags", page: 1, limit: 100 });
  return ok({ ...venue, events: upcoming.items }, { cache: PUBLIC_CACHE });
}
