import { buildEveningPlans, type DateQuery, type EveningPlan, type PlanEvent } from "@/lib/date-plan";
import { restaurantSnapshot } from "@/lib/restaurants";
import { searchEvents } from "@/server/data/events";

export async function loadEveningPlans(query: DateQuery, now = new Date()): Promise<EveningPlan[]> {
  try {
    const result = await searchEvents({
      when: query.when === "dagur" ? undefined : query.when,
      day: query.day ?? undefined,
      city: query.area ?? undefined,
      sort: "dags",
      page: 1,
      limit: 40,
    }, now, undefined, { skipCount: true, ...(query.when === "ikvold" ? { stillOn: true } : {}) });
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
    const seen = new Set<string>();
    const unique = events.filter((event) => {
      const key = `${event.title.toLocaleLowerCase("is")}|${event.nextStart.slice(0, 10)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return buildEveningPlans(restaurantSnapshot.places, unique, query);
  } catch {
    return [];
  }
}
