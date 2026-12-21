/** Verified venue points. A missing name is not given a city centroid. */
export const VENUE_COORDS: Record<string, { lat: number; lng: number; source: string }> = {
  "bíó paradís": { lat: 64.1456998, lng: -21.9260572, source: "OpenStreetMap way 136727421, Hverfisgata 54" },
  harpa: { lat: 64.1504326, lng: -21.9328535, source: "OpenStreetMap way 108335182" },
  "sambíóin kringlunni": { lat: 64.1297624, lng: -21.8962932, source: "OpenStreetMap node 6731652429" },
  "sambíóin egilshöll": { lat: 64.1467533, lng: -21.7716476, source: "OpenStreetMap node 3950062038" },
  smárabíó: { lat: 64.1009787, lng: -21.8816525, source: "OpenStreetMap node 3049680952" },
  laugarásbíó: { lat: 64.1481438, lng: -21.8670862, source: "OpenStreetMap way 96313900" },
  borgarleikhúsið: { lat: 64.1290135, lng: -21.896281, source: "OpenStreetMap way 45677454" },
  þjóðleikhúsið: { lat: 64.1472931, lng: -21.9310914, source: "OpenStreetMap way 94560555" },
};

export function venuePoint(name: string | null | undefined): { lat: number; lng: number; source: string } | null {
  if (!name) return null;
  return VENUE_COORDS[name.trim().toLocaleLowerCase("is")] ?? null;
}
