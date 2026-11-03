import { slugParam } from "@/lib/filters";
import { fail, ok, PUBLIC_CACHE } from "@/server/api";
import { getEventBySlug, getSimilarEvents } from "@/server/data/events";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = slugParam.safeParse((await params).slug);
  if (!slug.success) return fail(400, "invalid_slug", "Ógilt slug.");
  const ev = await getEventBySlug(slug.data);
  if (!ev) return fail(404, "not_found", "Viðburður fannst ekki.");
  const similar = await getSimilarEvents(
    ev.event.id,
    ev.categories.map((c) => c.slug),
    6,
  );
  const { venue, organizer, occurrences, categories, saveCount } = ev;
  return ok(
    {
      ...ev.event,
      venue,
      organizer: organizer ? { id: organizer.id, name: organizer.name, slug: organizer.slug, url: organizer.url } : null,
      categories,
      occurrences,
      saveCount,
      similar,
    },
    { cache: PUBLIC_CACHE },
  );
}
