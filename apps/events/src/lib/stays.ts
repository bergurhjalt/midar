import { safeLinkHref } from "./safe-url";
import snapshot from "../data/stays.json";
import { formatAddress } from "./place-name";

export type Stay = {
  id: string;
  kind: "hotel" | "guest_house";
  name: string;
  website: string;
  street: string | null;
  housenumber: string | null;
  postcode: string | null;
  city: string | null;
  phone: string | null;
  lat: number | null;
  lon: number | null;
};

const raw = snapshot as { extracted: string; places: Stay[] };
/** Only places whose website parses as an http(s) link: the page is built around that link. */
export const staySnapshot = { ...raw, places: raw.places.flatMap((p) => { const website = safeLinkHref(p.website); return website ? [{ ...p, website }] : []; }) };

export function stayLine(place: Stay, lang: "is" | "en"): string {
  const kind = place.kind === "hotel" ? (lang === "en" ? "Hotel" : "Hótel") : lang === "en" ? "Guest house" : "Gistiheimili";
  const where = formatAddress(place.street, place.housenumber, place.postcode, place.city);
  return [kind, where || null].filter(Boolean).join(" · ").replaceAll("—", ", ").replaceAll("–", ", ");
}
