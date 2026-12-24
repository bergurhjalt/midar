/**
 * This site lists places in Iceland. A usable coordinate outside the country is enough to exclude
 * a place. A missing or 0,0 coordinate is not: those rows stay unless the address names Denmark.
 */
const FOREIGN = /københavn|kobenhavn|copenhagen|frederiksberg|danmark|denmark/i;

export function inIceland(place: { lat?: number | null; lon?: number | null; city?: string | null; address?: string | null; street?: string | null }): boolean {
  const lat = place.lat;
  const lon = place.lon;
  const usable = lat != null && lon != null && !(lat === 0 && lon === 0);
  if (usable) return lat >= 63.2 && lat <= 66.7 && lon >= -24.7 && lon <= -13.0;
  return !FOREIGN.test(`${place.city ?? ""} ${place.address ?? ""} ${place.street ?? ""}`);
}
