import { buildEveningPlans, type DateQuery, type EveningPlan, type PlanEvent } from "@/lib/date-plan";
import { restaurantSnapshot } from "@/lib/restaurants";
import { searchEvents } from "@/server/data/events";

export async function loadEveningPlans(query: DateQuery): Promise<EveningPlan[]> {
  try {
    const result = await searchEvents({
      when: query.when === "dagur" ? undefined : query.when,
      day: query.day ?? undefined,
      city: query.area ?? undefined,
      sort: "dags",
      page: 1,
      limit: 40,
    });
    const events: PlanEvent[] = result.items.map((item) => ({
      slug: item.slug,
      title: item.title,
      categorySlug: item.categorySlug,
      venueName: item.venueName,
      venueCity: item.venueCity,
      lat: item.lat,
      lng: item.lng,
      nextStart: item.nextStart.toISOString(),
      ticketUrl: null,
      priceMin: item.priceMin,
      priceMax: item.priceMax,
      picture: item.picture,
    }));
    return buildEveningPlans(restaurantSnapshot.places, events, query);
  } catch {
    return [];
  }
}
