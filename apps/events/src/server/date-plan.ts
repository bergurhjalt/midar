import { buildEveningPlans, type DateQuery, type EveningPlan, type PlanEvent } from "@/lib/date-plan";
import { restaurantSnapshot } from "@/lib/restaurants";
import { addDays, startOfDay } from "@/lib/time";
import { searchEvents } from "@/server/data/events";

export async function loadEveningPlans(query: DateQuery): Promise<EveningPlan[]> {
  try {
    const now = new Date();
    const today = startOfDay(now);
    const tonight = query.when === "ikvold"
      ? { from: new Date(today.getTime() + 17 * 3_600_000), to: new Date(addDays(today, 1).getTime() + 4 * 3_600_000) }
      : undefined;
    const result = await searchEvents({
      when: query.when === "dagur" ? undefined : query.when,
      day: query.day ?? undefined,
      city: query.area ?? undefined,
      sort: "dags",
      page: 1,
      limit: 40,
    }, now, tonight);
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
