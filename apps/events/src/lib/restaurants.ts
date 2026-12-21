import snapshot from "../data/restaurants.json";
import type { Lang } from "./i18n";

export type Restaurant = {
  id: string;
  name: string;
  website: string;
  street: string | null;
  housenumber: string | null;
  postcode: string | null;
  city: string | null;
  cuisine: string | null;
  phone: string | null;
  openingHours: string | null;
  lat: number | null;
  lon: number | null;
};

export const restaurantSnapshot = snapshot as {
  source: string;
  license: string;
  extracted: string;
  via: string;
  places: Restaurant[];
};

/** One line from facts the OpenStreetMap tags actually contain. */
export function restaurantLine(place: Restaurant, lang: Lang): string {
  const street = [place.street, place.housenumber].filter(Boolean).join(" ");
  const where = [street || null, place.postcode, place.city].filter(Boolean).join(", ");
  const cuisine = place.cuisine ? place.cuisine.replaceAll("_", " ").replaceAll(";", ", ") : null;
  const kind = lang === "en" ? "Restaurant" : "Veitingastaður";
  return [kind, where || null, cuisine].filter(Boolean).join(" · ");
}

export function restaurantsByCity(places: Restaurant[] = restaurantSnapshot.places): { city: string; places: Restaurant[] }[] {
  const groups = new Map<string, Restaurant[]>();
  for (const place of places) {
    const city = place.city?.trim() || "";
    const list = groups.get(city) ?? [];
    list.push(place);
    groups.set(city, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => {
      if (!a) return 1;
      if (!b) return -1;
      if (a === "Reykjavík") return -1;
      if (b === "Reykjavík") return 1;
      return a.localeCompare(b, "is");
    })
    .map(([city, items]) => ({ city, places: items }));
}
