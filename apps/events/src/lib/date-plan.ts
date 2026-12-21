import { bookingAction, bookingUrl, type BookingAction } from "./booking";
import type { Picture } from "./images";
import type { Restaurant } from "./restaurants";
import { slugForRestaurant } from "./restaurant-slug";

export type DateWhen = "ikvold" | "helgin" | "dagur";
export type DateVibe = "allt" | "romantiskt" | "virkt" | "menning" | "matur" | "notalegt";
export type DateBudget = "skiptir-ekki" | "med-verdi" | "an-verd";
export type DateIdea = "rigning" | "fyrsta" | null;

export type PlanEvent = {
  slug: string;
  title: string;
  categorySlug: string | null;
  venueCity: string | null;
  lat: number | null;
  lng: number | null;
  nextStart: string;
  ticketUrl: string | null;
  priceMin: number | null;
  priceMax: number | null;
  picture: Picture | null;
};

export type PlanStep = {
  kind: "restaurant" | "event";
  title: string;
  when: string | null;
  place: string | null;
  distanceKm: number | null;
  href: string;
  external: boolean;
  action: BookingAction | null;
};

export type EveningPlan = {
  id: string;
  titleIs: string;
  titleEn: string;
  picture: Picture | null;
  eventTitle: string;
  categorySlug: string | null;
  priceMin: number | null;
  priceMax: number | null;
  steps: PlanStep[];
};

export type DateQuery = {
  when: DateWhen;
  day: string | null;
  vibe: DateVibe;
  area: string | null;
  budget: DateBudget;
  idea: DateIdea;
  swap: number;
};

const VIBE_CATEGORIES: Record<DateVibe, string[] | null> = {
  allt: null,
  romantiskt: ["tonlist", "leikhus", "syningar"],
  virkt: ["ithrottir"],
  menning: ["leikhus", "syningar", "tonlist", "kvikmyndir"],
  matur: null,
  notalegt: ["kvikmyndir", "syningar"],
};

export function parseDateQuery(raw: Record<string, string | string[] | undefined>): DateQuery {
  const one = (key: string) => {
    const value = raw[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const whenRaw = one("hvenaer");
  const when: DateWhen = whenRaw === "helgin" || whenRaw === "dagur" ? whenRaw : "ikvold";
  const day = when === "dagur" && /^\d{4}-\d{2}-\d{2}$/.test(one("dagur") ?? "") ? one("dagur")! : null;
  const vibeRaw = one("vibe");
  const vibe: DateVibe = vibeRaw === "romantiskt" || vibeRaw === "virkt" || vibeRaw === "menning" || vibeRaw === "matur" || vibeRaw === "notalegt" ? vibeRaw : "allt";
  const budgetRaw = one("budget");
  const budget: DateBudget = budgetRaw === "med-verdi" || budgetRaw === "an-verd" ? budgetRaw : "skiptir-ekki";
  const ideaRaw = one("hugmynd");
  const idea: DateIdea = ideaRaw === "rigning" || ideaRaw === "fyrsta" ? ideaRaw : null;
  const swap = Math.max(0, Number(one("skipta") ?? 0) || 0);
  const area = one("svaedi")?.trim() || "Reykjavík";
  return { when, day: when === "dagur" ? day : null, vibe, area, budget, idea, swap };
}

export function dateQueryString(query: DateQuery): string {
  const params = new URLSearchParams();
  params.set("hvenaer", query.when);
  if (query.day) params.set("dagur", query.day);
  params.set("vibe", query.vibe);
  if (query.area) params.set("svaedi", query.area);
  if (query.budget !== "skiptir-ekki") params.set("budget", query.budget);
  if (query.idea) params.set("hugmynd", query.idea);
  if (query.swap) params.set("skipta", String(query.swap));
  return params.toString();
}

function km(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const toRad = (n: number) => (n * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function sameArea(city: string | null, area: string | null): boolean {
  if (!area) return true;
  return (city ?? "").toLocaleLowerCase("is").includes(area.toLocaleLowerCase("is"));
}

function eventFits(event: PlanEvent, query: DateQuery): boolean {
  if (!sameArea(event.venueCity, query.area)) return false;
  if (query.budget === "med-verdi" && !(typeof event.priceMin === "number" && event.priceMin > 0)) return false;
  if (query.budget === "an-verd" && typeof event.priceMin === "number" && event.priceMin > 0) return false;
  const indoor = ["kvikmyndir", "leikhus", "tonlist", "syningar"];
  if (query.idea === "rigning" && !indoor.includes(event.categorySlug ?? "")) return false;
  const allowed = query.idea === "fyrsta" ? ["kvikmyndir", "syningar", "tonlist"] : VIBE_CATEGORIES[query.vibe];
  if (allowed && !allowed.includes(event.categorySlug ?? "")) return false;
  return true;
}

/** Build up to three plans from real restaurants and real events. No invented time, price or table. */
export function buildEveningPlans(restaurants: Restaurant[], events: PlanEvent[], query: DateQuery): EveningPlan[] {
  const places = restaurants
    .filter((place) => sameArea(place.city, query.area) && place.lat != null && place.lon != null)
    .sort((a, b) => Number(Boolean(bookingUrl(b.website))) - Number(Boolean(bookingUrl(a.website))));
  const shows = events.filter((event) => eventFits(event, query)).sort((a, b) => a.nextStart.localeCompare(b.nextStart));
  const pairs: { place: Restaurant; event: PlanEvent; distance: number | null }[] = [];
  for (const event of shows) {
    let best: { place: Restaurant; distance: number | null } | null = null;
    for (const place of places) {
      const distance = event.lat != null && event.lng != null && place.lat != null && place.lon != null ? km(place.lat, place.lon, event.lat, event.lng) : null;
      if (distance != null && distance > 4) continue;
      if (distance == null && place.city && event.venueCity && place.city !== event.venueCity) continue;
      const betterBooking = bookingUrl(place.website) && !bookingUrl(best?.place.website ?? "");
      if (!best || betterBooking || (Boolean(bookingUrl(place.website)) === Boolean(bookingUrl(best.place.website)) && (distance ?? 99) < (best.distance ?? 99))) {
        best = { place, distance };
      }
    }
    if (best) pairs.push({ place: best.place, event, distance: best.distance });
  }
  const unique: typeof pairs = [];
  const seen = new Set<string>();
  for (const pair of pairs) {
    if (seen.has(pair.place.website) || seen.has(pair.event.slug)) continue;
    seen.add(pair.place.website);
    seen.add(pair.event.slug);
    unique.push(pair);
  }
  const start = unique.length ? query.swap % unique.length : 0;
  const chosen = [...unique.slice(start), ...unique.slice(0, start)].slice(0, 3);
  return chosen.map((pair, index) => {
    const slug = slugForRestaurant(pair.place);
    const restaurantStep: PlanStep = {
      kind: "restaurant",
      title: pair.place.name,
      when: null,
      place: pair.place.city,
      distanceKm: pair.distance,
      href: slug ? `/matur-og-drykkur/${slug}` : pair.place.website,
      external: !slug,
      action: bookingAction(pair.place),
    };
    const eventStep: PlanStep = {
      kind: "event",
      title: pair.event.title,
      when: pair.event.nextStart,
      place: pair.event.venueCity,
      distanceKm: pair.distance,
      href: pair.event.ticketUrl || `/vidburdir/${pair.event.slug}`,
      external: Boolean(pair.event.ticketUrl),
      action: null,
    };
    const eventHour = new Date(pair.event.nextStart).getUTCHours();
    const steps = eventHour < 17 ? [eventStep, restaurantStep] : [restaurantStep, eventStep];
    return {
      id: `${pair.place.website}-${pair.event.slug}-${index}`,
      titleIs: `${pair.place.name} og ${pair.event.title}`,
      titleEn: `${pair.place.name} and ${pair.event.title}`,
      picture: pair.event.picture,
      eventTitle: pair.event.title,
      categorySlug: pair.event.categorySlug,
      priceMin: pair.event.priceMin,
      priceMax: pair.event.priceMax,
      steps,
    };
  });
}
