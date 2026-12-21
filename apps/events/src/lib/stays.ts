import snapshot from "../data/stays.json";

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

export const staySnapshot = snapshot as { extracted: string; places: Stay[] };

export function stayLine(place: Stay, lang: "is" | "en"): string {
  const kind = place.kind === "hotel" ? (lang === "en" ? "Hotel" : "Hótel") : lang === "en" ? "Guest house" : "Gistiheimili";
  const street = [place.street, place.housenumber].filter(Boolean).join(" ");
  const where = [street || null, place.postcode, place.city].filter(Boolean).join(", ");
  return [kind, where || null].filter(Boolean).join(" · ").replaceAll("—", ", ").replaceAll("–", ", ");
}
