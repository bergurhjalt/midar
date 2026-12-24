import type { Lang } from "./locale";

const EARTH_M = 6_371_000;
const DETOUR = 1.3;
const METRES_PER_MINUTE = 80;

/** City centroids and other fallback points that are not a venue. */
const CENTROIDS: { lat: number; lng: number }[] = [
  { lat: 64.1466, lng: -21.9426 },
  { lat: 64.1355, lng: -21.8954 },
  { lat: 64.1123, lng: -21.912 },
  { lat: 65.6835, lng: -18.0878 },
];

export function metresBetween(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const toRad = (n: number) => (n * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return EARTH_M * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function isCentroid(lat: number | null | undefined, lng: number | null | undefined): boolean {
  if (lat == null || lng == null) return true;
  return CENTROIDS.some((point) => metresBetween(lat, lng, point.lat, point.lng) < 80);
}

export function usablePoint(lat: number | null | undefined, lng: number | null | undefined): lat is number {
  return typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng) && !isCentroid(lat, lng);
}

/** Walking minutes from straight-line distance, with a 1.3 street detour at 80 m/min. */
export function walkMinutes(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const metres = metresBetween(aLat, aLon, bLat, bLon) * DETOUR;
  return Math.max(2, Math.ceil(metres / METRES_PER_MINUTE));
}

export function walkLabel(minutes: number | null, lang: Lang): string | null {
  if (minutes == null || !Number.isFinite(minutes)) return null;
  if (minutes > 25) {
    const drive = Math.max(1, Math.ceil(minutes / 4));
    return lang === "is" ? `${drive} mín akstur` : `${drive} min drive`;
  }
  return lang === "is" ? `${minutes} mín ganga` : `${minutes} min walk`;
}
