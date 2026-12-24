import { eventTitle } from "@/lib/i18n";
import { buildEveningPlan, parseEveningQuery, type EveningQuery, type PlanEventInput } from "@/lib/evening-plan";
import { getPlanEvent } from "@/server/data/events";

export async function loadEveningPlan(slug: string, raw: Record<string, string | string[] | undefined>, now = new Date()) {
  const query = parseEveningQuery(raw);
  const row = await getPlanEvent(slug, now);
  if (!row) return { query, plan: buildEveningPlan(null, query, now), title: null as string | null };
  const venue = row.venue;
  const input: PlanEventInput = {
    slug: row.event.slug,
    title: row.event.title,
    kind: row.event.kind,
    categorySlug: row.categorySlug,
    venueName: venue && !venue.isPlaceholder ? venue.name : venue?.address ?? venue?.city ?? null,
    lat: venue?.lat ?? null,
    lng: venue?.lng ?? null,
    ticketUrl: row.event.url,
    priceMin: row.event.priceMin,
    priceMax: row.event.priceMax,
    picture: row.picture && row.picture.fromVenue ? null : row.picture,
    runtimeMinutes: row.runtimeMinutes,
    occurrences: row.occurrences.map((o) => ({
      startsAt: o.startsAt,
      endsAt: o.endsAt,
      allDay: o.allDay,
      status: o.status,
      priceMin: o.priceMin,
      priceMax: o.priceMax,
      ticketUrl: o.ticketUrl,
    })),
  };
  return { query, plan: buildEveningPlan(input, query, now), title: eventTitle(row.event, "is"), titleEn: eventTitle(row.event, "en"), eventId: row.event.id };
}

export type { EveningQuery };
