import { slugParam } from "@/lib/filters";
import { fail, ok, PUBLIC_CACHE } from "@/server/api";
import { getEventBySlug, getSimilarEvents } from "@/server/data/events";
import { resolveRedirect } from "@/server/redirects";
import { sourceInfo } from "@/lib/summary";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = slugParam.safeParse((await params).slug);
  if (!slug.success) return fail(400, "invalid_slug", "Ógilt slug.");
  const ev = await getEventBySlug(slug.data);
  if (!ev) {
    const to = await resolveRedirect(slug.data);
    if (to) return new Response(null, { status: 301, headers: { location: `/api/v1/events/${encodeURIComponent(to)}`, "cache-control": PUBLIC_CACHE } });
    return fail(404, "not_found", "Viðburður fannst ekki.");
  }
  const similar = await getSimilarEvents(
    ev.event.id,
    ev.categories.map((c) => c.slug),
    6,
  );
  const { venue, organizer, occurrences, categories, saveCount } = ev;
  // Internal bookkeeping stays out of the public API.
  const { lockedFields: _locked, isSeed: _seed, ...event } = ev.event;
  return ok(
    {
      ...event,
      venue: venue?.isPlaceholder ? { ...venue, name: null, slug: null } : venue,
      sources: ev.sources.map((s) => ({ name: sourceInfo(s.name).label, url: s.url })),
      organizer: organizer ? { id: organizer.id, name: organizer.name, slug: organizer.slug, url: organizer.url } : null,
      categories,
      occurrences,
      saveCount,
      similar,
    },
    { cache: PUBLIC_CACHE },
  );
}
