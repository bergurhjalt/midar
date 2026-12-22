import { buildCalendar } from "@/lib/ical";
import { absoluteUrl, SITE_NAME } from "@/lib/site";
import { loadFeed, type FeedKind } from "@/server/data/ical";

/**
 * Calendar feeds (webcal/iCal) for subscribing in Google or Apple Calendar:
 *   /dagatal/stadur/<venue>.ics     /dagatal/flokkur/<category>.ics   /dagatal/hatid/<festival>.ics
 *   /dagatal/plan/<code>.ics        /dagatal/vidburdur/<event>.ics
 * Cancelled showings stay in the feed with STATUS:CANCELLED so subscribed calendars update.
 * Calendar clients poll every few hours; the CDN caches for an hour.
 */
const KINDS: FeedKind[] = ["stadur", "flokkur", "hatid", "plan", "vidburdur"];
const PAGE: Record<FeedKind, (slug: string) => string> = {
  stadur: (s) => `/stadir/${s}`,
  flokkur: (s) => `/flokkar/${s}`,
  hatid: (s) => `/hatidir/${s}`,
  plan: (s) => `/vid-forum/${s}`,
  vidburdur: (s) => `/vidburdir/${s}`,
};

export const revalidate = 3600;

export async function GET(_req: Request, { params }: { params: Promise<{ kind: string; file: string }> }) {
  const { kind, file } = await params;
  const slug = decodeURIComponent(file).replace(/\.ics$/i, "");
  if (!KINDS.includes(kind as FeedKind) || !/^[a-z0-9-]{1,120}$/.test(slug)) return new Response("Not found", { status: 404 });
  const feed = await loadFeed(kind as FeedKind, slug);
  if (!feed) return new Response("Not found", { status: 404 });
  const body = buildCalendar({
    name: kind === "vidburdur" || kind === "plan" ? feed.name : `${feed.name} · ${SITE_NAME}`,
    url: absoluteUrl(PAGE[kind as FeedKind](slug)),
    events: feed.rows.map((r) => ({
      uid: `${r.occurrence_id}@midar`,
      start: new Date(r.starts_at),
      end: r.ends_at ? new Date(r.ends_at) : null,
      allDay: r.all_day,
      title: r.title,
      location: [r.venue, r.city].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(", ") || undefined,
      url: absoluteUrl(`/vidburdir/${r.slug}`),
      description: [r.title_en && r.title_en !== r.title ? r.title_en : null, r.ticket_url ? `Miðar / Tickets: ${r.ticket_url}` : null, absoluteUrl(`/vidburdir/${r.slug}`)].filter(Boolean).join("\n"),
      status: r.status === "cancelled" ? "CANCELLED" : r.status === "postponed" ? "TENTATIVE" : "CONFIRMED",
      updated: new Date(r.updated_at),
    })),
  });
  return new Response(body, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `inline; filename="${slug}.ics"`,
      "cache-control": "public, s-maxage=3600, stale-while-revalidate=21600",
    },
  });
}
