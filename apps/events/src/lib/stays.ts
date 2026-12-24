import type { Lang } from "@/lib/locale";
import { inIceland } from "./in-iceland";
import { safeLinkHref } from "./safe-url";
import snapshot from "../data/stays.json";
import { formatAddress } from "./place-name";
import { plainDashes } from "./plain-dashes";
import { say } from "./say";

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
const stayCatalogPlaces = raw.places.flatMap((p) => { const website = safeLinkHref(p.website); return website ? [{ ...p, website }] : []; });
/** Every stay with a usable website, including any outside Iceland. */
export const stayCatalog = { ...raw, places: stayCatalogPlaces };
/** Stays this site lists: in Iceland only. */
export const staySnapshot = { ...raw, places: stayCatalogPlaces.filter((place) => inIceland(place)) };

export function stayLine(place: Stay, lang: Lang): string {
  const kind = place.kind === "hotel" ? (say(lang, "Hótel", "Hotel")) : say(lang, "Gistiheimili", "Guest house");
  const where = formatAddress(place.street, place.housenumber, place.postcode, place.city);
  return plainDashes([kind, where || null].filter(Boolean).join(" · "));
}
