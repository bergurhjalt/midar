import snapshot from "../data/bars-cafes.json";

export type OsmAmenity = "bar" | "pub" | "cafe";

export type OsmBarCafe = {
  id: string;
  name: string;
  amenity: OsmAmenity;
  website: string | null;
  street: string | null;
  housenumber: string | null;
  postcode: string | null;
  city: string | null;
  openingHours: string;
  lat: number | null;
  lon: number | null;
};

const data = snapshot as {
  source: string;
  license: string;
  attribution: string;
  extracted: string;
  via: string;
  places: OsmBarCafe[];
};

export const barsCafesSnapshot = data;
