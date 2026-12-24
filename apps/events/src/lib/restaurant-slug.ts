import { inIceland } from "./in-iceland";
import { restaurantCatalog, type Restaurant } from "./restaurants";

function slugPart(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ð/g, "d")
    .replace(/þ/g, "th")
    .replace(/æ/g, "ae")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

/** Stable slug from the published name and town. A repeated pair gets a numeric suffix. */
export function restaurantSlugMap(places: Restaurant[] = restaurantCatalog.places): Map<string, Restaurant> {
  const used = new Map<string, number>();
  const bySlug = new Map<string, Restaurant>();
  const ordered = [...places].sort((a, b) => `${a.name}|${a.city}|${a.website}`.localeCompare(`${b.name}|${b.city}|${b.website}`, "is"));
  for (const place of ordered) {
    const base = [slugPart(place.name), slugPart(place.city ?? "")].filter(Boolean).join("-") || "stadur";
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    bySlug.set(n === 1 ? base : `${base}-${n}`, place);
  }
  return bySlug;
}

export function restaurantBySlug(slug: string): Restaurant | null {
  const place = restaurantSlugMap().get(slug) ?? null;
  return place && inIceland(place) ? place : null;
}

/** A published slug whose place is outside Iceland. The detail URL answers 410. */
export function restaurantGone(slug: string): boolean {
  const place = restaurantSlugMap().get(slug);
  return Boolean(place && !inIceland(place));
}

/** Slugs that stay on the site, in the same order as the full slug map. */
export function listedRestaurantSlugs(): string[] {
  return [...restaurantSlugMap()].filter(([, place]) => inIceland(place)).map(([slug]) => slug);
}

export function slugForRestaurant(place: Restaurant): string | null {
  for (const [slug, item] of restaurantSlugMap()) {
    if (item.website === place.website && item.name === place.name) return slug;
  }
  return null;
}
