import { inIceland } from "./in-iceland";
import { stayCatalog, type Stay } from "./stays";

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

export function staySlugMap(places: Stay[] = stayCatalog.places): Map<string, Stay> {
  const used = new Map<string, number>();
  const bySlug = new Map<string, Stay>();
  const ordered = [...places].sort((a, b) => `${a.name}|${a.city}|${a.id}`.localeCompare(`${b.name}|${b.city}|${b.id}`, "is"));
  for (const place of ordered) {
    const base = [slugPart(place.name), slugPart(place.city ?? "")].filter(Boolean).join("-") || "gisting";
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    bySlug.set(n === 1 ? base : `${base}-${n}`, place);
  }
  return bySlug;
}

export function stayBySlug(slug: string): Stay | null {
  const place = staySlugMap().get(slug) ?? null;
  return place && inIceland(place) ? place : null;
}

export function stayGone(slug: string): boolean {
  const place = staySlugMap().get(slug);
  return Boolean(place && !inIceland(place));
}

export function listedStaySlugs(): string[] {
  return [...staySlugMap()].filter(([, place]) => inIceland(place)).map(([slug]) => slug);
}

export function slugForStay(place: Stay): string | null {
  for (const [slug, item] of staySlugMap()) {
    if (item.id === place.id) return slug;
  }
  return null;
}
