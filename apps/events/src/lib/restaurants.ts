import snapshot from "../data/restaurants.json";
import bookingSnapshot from "../data/booking-restaurants.json";
import type { Lang } from "./i18n";
import { inIceland } from "./in-iceland";
import { formatAddress, placeName } from "./place-name";
import { say } from "./say";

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
  /** A table-booking URL found on the restaurant's own site or a Dineout page. */
  bookingUrl?: string | null;
  bookingProvider?: "dineout" | "noona" | null;
  /** Bakery, cafe or bar when the booking page or OpenStreetMap states that kind. */
  kind?: "bakari" | "kaffihus" | "bar" | null;
  image?: string | null;
  imageSource?: string | null;
  lat: number | null;
  lon: number | null;
  /** Separate booking pages, only when each location has its own stored URL. */
  bookingLocations?: { label: string; href: string }[] | null;
};

type BookingPlace = {
  id: string;
  name: string;
  provider: "dineout" | "noona";
  bookingUrl: string;
  address: string;
  street?: string | null;
  housenumber?: string | null;
  postcode?: string | null;
  city?: string | null;
  kind?: "bakari" | "kaffihus" | "bar" | null;
  lat: number | null;
  lon: number | null;
  image?: string | null;
  imageSource?: string | null;
};

function foldName(value: string): string {
  return value.toLocaleLowerCase("is").replace(/[^a-z0-9áéíóúýþæðö]+/gi, "");
}

function cityFromAddress(address: string): string | null {
  const parts = address.split(",").map((part) => part.trim()).filter(Boolean);
  const last = parts.at(-1)?.replace(/\s*(Ísland|Iceland)$/i, "").trim();
  const town = last && !/^(ísland|iceland)$/i.test(last) ? last : parts.at(-2) ?? null;
  return placeName(town?.replace(/^\d{3}\s+/, "") ?? null);
}

/** Attach a booking page only when exactly one OpenStreetMap restaurant has the same name and town. */
function mergeBookings(places: Restaurant[]): Restaurant[] {
  const bookings = (bookingSnapshot as { places: BookingPlace[] }).places;
  const used = new Set<string>();
  const merged = places.map((place) => {
    const hits = bookings.filter((booking) => foldName(booking.name) === foldName(place.name) && (!place.city || !cityFromAddress(booking.address) || placeName(place.city) === cityFromAddress(booking.address)));
    if (hits.length !== 1) return place;
    used.add(hits[0]!.id);
    const booking = hits[0]!;
    return { ...place, id: place.id || booking.id, bookingUrl: booking.bookingUrl, bookingProvider: booking.provider, kind: booking.kind ?? place.kind ?? null, postcode: place.postcode ?? booking.postcode ?? null, image: booking.image ?? null, imageSource: booking.imageSource ?? null, lat: place.lat ?? booking.lat, lon: place.lon ?? booking.lon };
  });
  for (const booking of bookings) {
    if (used.has(booking.id)) continue;
    merged.push({
      id: booking.id,
      name: booking.name,
      website: booking.bookingUrl,
      street: booking.street ?? booking.address,
      housenumber: booking.housenumber ?? null,
      postcode: booking.postcode ?? null,
      city: placeName(booking.city) ?? cityFromAddress(booking.address),
      cuisine: null,
      phone: null,
      openingHours: null,
      bookingUrl: booking.bookingUrl,
      bookingProvider: booking.provider,
      kind: booking.kind ?? null,
      image: booking.image ?? null,
      imageSource: booking.imageSource ?? null,
      lat: booking.lat,
      lon: booking.lon,
    });
  }
  return withIds(merged);
}

/**
 * The OpenStreetMap extract has no ids (every `id` is ""), and lists keyed by id then repeat the
 * key "" (React warns, and reconciliation can drop or duplicate cards). Give each place a stable,
 * unique id: its own, else one built from name, town and position.
 */
function withIds(places: Restaurant[]): Restaurant[] {
  const seen = new Set<string>();
  return places.map((place) => {
    let id = place.id || `osm:${foldName(place.name)}:${foldName(place.city ?? "")}:${place.lat ?? ""},${place.lon ?? ""}`;
    for (let n = 2; seen.has(id); n++) id = `${place.id || id.replace(/#\d+$/, "")}#${n}`;
    seen.add(id);
    return id === place.id ? place : { ...place, id };
  });
}

const osmSnapshot = snapshot as {
  source: string;
  license: string;
  extracted: string;
  via: string;
  places: Restaurant[];
};

const mergedRestaurants = mergeBookings(osmSnapshot.places);
/** Every merged place, including those outside Iceland, so an old detail URL can answer 410. */
export const restaurantCatalog = { ...osmSnapshot, places: mergedRestaurants };
/** Places this site lists: in Iceland only. */
export const restaurantSnapshot = { ...osmSnapshot, places: mergedRestaurants.filter((place) => inIceland(place)) };

const CUISINE: Record<string, { is: string; en: string }> = {
  pizza: { is: "pítsa", en: "pizza" },
  regional: { is: "svæðisbundið", en: "regional" },
  burger: { is: "borgari", en: "burger" },
  indian: { is: "indverskt", en: "Indian" },
  fish: { is: "fiskur", en: "fish" },
  seafood: { is: "sjávarfang", en: "seafood" },
  international: { is: "alþjóðlegt", en: "international" },
  local: { is: "staðbundið", en: "local" },
  fish_and_chips: { is: "fiskur og franskar", en: "fish and chips" },
  italian: { is: "ítalskt", en: "Italian" },
  grill: { is: "grill", en: "grill" },
  thai: { is: "taílenskt", en: "Thai" },
  american: { is: "bandarískt", en: "American" },
  asian: { is: "asískt", en: "Asian" },
  japanese: { is: "japanskt", en: "Japanese" },
  sushi: { is: "sushi", en: "sushi" },
  steak_house: { is: "steikhús", en: "steak house" },
  sandwich: { is: "samloka", en: "sandwich" },
  coffee_shop: { is: "kaffihús", en: "coffee shop" },
  salad: { is: "salat", en: "salad" },
  soup: { is: "súpa", en: "soup" },
  dessert: { is: "eftirréttur", en: "dessert" },
  chocolate: { is: "súkkulaði", en: "chocolate" },
  fine_dining: { is: "fínn matur", en: "fine dining" },
  kebab: { is: "kebab", en: "kebab" },
  mexican: { is: "mexíkóskt", en: "Mexican" },
  cake: { is: "kaka", en: "cake" },
  coffee: { is: "kaffi", en: "coffee" },
  icelandic: { is: "íslenskt", en: "Icelandic" },
  islandaise: { is: "íslenskt", en: "Icelandic" },
  diner: { is: "diner", en: "diner" },
  fries: { is: "franskar", en: "fries" },
  bistro: { is: "bistro", en: "bistro" },
  chinese: { is: "kínverskt", en: "Chinese" },
  mediterranean: { is: "miðjarðarhafs", en: "Mediterranean" },
  turkish: { is: "tyrkneskt", en: "Turkish" },
  new_nordic_cuisine: { is: "ný norræn matargerð", en: "New Nordic" },
  chicken: { is: "kjúklingur", en: "chicken" },
  noodle: { is: "núðlur", en: "noodles" },
  italian_pizza: { is: "ítölsk pítsa", en: "Italian pizza" },
  buffet: { is: "hlaðborð", en: "buffet" },
  tapas: { is: "tapas", en: "tapas" },
  fast_food: { is: "skyndibiti", en: "fast food" },
  bar_and_grill: { is: "bar og grill", en: "bar and grill" },
  breakfast: { is: "morgunverður", en: "breakfast" },
  barbecue: { is: "barbecue", en: "barbecue" },
  curry: { is: "karrí", en: "curry" },
  vietnamese: { is: "víetnamskt", en: "Vietnamese" },
  ethiopian: { is: "eþíópískt", en: "Ethiopian" },
  peruvian: { is: "perúskt", en: "Peruvian" },
  latin: { is: "suður-amerískt", en: "Latin American" },
};

const CUISINE_PHRASE: Record<string, { is: string; en: string; adjective?: boolean }> = {
  mediterranean: { is: "Miðjarðarhafs", en: "Mediterranean", adjective: true },
  turkish: { is: "tyrkneskur", en: "Turkish", adjective: true },
  italian: { is: "ítalskur", en: "Italian", adjective: true },
  indian: { is: "indverskur", en: "Indian", adjective: true },
  thai: { is: "taílenskur", en: "Thai", adjective: true },
  japanese: { is: "japanskur", en: "Japanese", adjective: true },
  chinese: { is: "kínverskur", en: "Chinese", adjective: true },
  mexican: { is: "mexíkóskur", en: "Mexican", adjective: true },
  american: { is: "bandarískur", en: "American", adjective: true },
  asian: { is: "asískur", en: "Asian", adjective: true },
  icelandic: { is: "íslenskur", en: "Icelandic", adjective: true },
  islandaise: { is: "íslenskur", en: "Icelandic", adjective: true },
  vietnamese: { is: "víetnamskur", en: "Vietnamese", adjective: true },
  french: { is: "franskur", en: "French", adjective: true },
};

/** Translate a stored cuisine tag. An unknown tag stays readable and is not guessed. */
export function cuisineLabel(raw: string, lang: Lang): string {
  return cuisinePhrase(raw, lang);
}

/** A readable cuisine line, for example "Miðjarðarhafs og tyrkneskur matur". */
export function cuisinePhrase(raw: string, lang: Lang): string {
  const parts = raw
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const key = part.toLowerCase();
      const phrase = CUISINE_PHRASE[key];
      if (phrase) return { text: say(lang, phrase.is, phrase.en), adjective: Boolean(phrase.adjective) };
      const known = CUISINE[key];
      return { text: known ? say(lang, known.is, known.en) : part.replaceAll("_", " "), adjective: false };
    });
  if (parts.length === 0) return "";
  const joined =
    parts.length === 1
      ? parts[0]!.text
      : `${parts
          .slice(0, -1)
          .map((part) => part.text)
          .join(", ")} ${say(lang, "og", "and")} ${parts.at(-1)!.text}`;
  const cuisineWord = { is: "matur", en: "food", de: "Küche", fr: "Cuisine", es: "Cocina", it: "Cucina", pl: "Kuchnia", zh: "菜", ja: "料理" }[lang];
  const phrase = parts.every((part) => part.adjective)
    ? lang === "is" || lang === "en" || lang === "de"
      ? `${joined} ${cuisineWord}`
      : lang === "zh" || lang === "ja"
        ? `${joined}${cuisineWord}`
        : `${cuisineWord} ${joined.toLocaleLowerCase(lang)}`
    : joined;
  const locale = lang === "zh" ? "zh-Hans" : lang === "ja" ? "ja-JP" : lang;
  return phrase.charAt(0).toLocaleUpperCase(locale) + phrase.slice(1);
}

function kindLabel(place: Restaurant, lang: Lang): string {
  if (place.kind === "bakari") return say(lang, "Bakarí", "Bakery");
  if (place.kind === "kaffihus") return say(lang, "Kaffihús", "Café");
  if (place.kind === "bar") return "Bar";
  return say(lang, "Veitingastaður", "Restaurant");
}

/** Dineout writes "2 staðsetningar" when a name has more than one room. That is a count, not a street or a town. */
export function locationCount(value: string | null | undefined): number | null {
  const match = /^(\d+)\s+staðsetningar$/i.exec(value?.trim() ?? "");
  return match ? Number(match[1]) : null;
}

export function locationCountLabel(count: number, lang: Lang): string {
  if (lang === "is") return `${count} ${count === 1 ? "staðsetning" : "staðsetningar"}`;
  const words = { en: ["location", "locations"], de: ["Standort", "Standorte"], fr: ["adresse", "adresses"], es: ["ubicación", "ubicaciones"], it: ["sede", "sedi"], pl: ["lokalizacja", "lokalizacje"], zh: ["个地点", "个地点"], ja: ["か所", "か所"] } as const;
  const pair = words[lang];
  return `${count} ${count === 1 ? pair[0] : pair[1]}`;
}

/** Distinct https booking pages for separate locations. A shared URL is not a choice. */
export function separateBookingLocations(place: Pick<Restaurant, "bookingLocations">): { label: string; href: string }[] {
  const seen = new Set<string>();
  const rows: { label: string; href: string }[] = [];
  for (const row of place.bookingLocations ?? []) {
    const href = row.href?.trim();
    const label = row.label?.trim();
    if (!href?.startsWith("https://") || !label || seen.has(href)) continue;
    seen.add(href);
    rows.push({ label, href });
  }
  return rows.length > 1 ? rows : [];
}

/** One line from facts the listing actually contains. A known postcode sits between the street and the town. */
export function restaurantLine(place: Restaurant, lang: Lang): string {
  const count = locationCount(place.street) ?? locationCount(place.city);
  const housenumber = place.postcode && place.housenumber ? place.housenumber.replace(new RegExp(`,\\s*${place.postcode}$`), "") : place.housenumber;
  const town = place.city && !locationCount(place.city) ? place.city : null;
  // A count with no street and no town does not carry a postcode: "2 staðsetningar, 101" is not an address.
  const counted = count ? [locationCountLabel(count, lang), town ? place.postcode : null, town].filter(Boolean).join(", ") : null;
  const where = counted ?? (town ? formatAddress(place.street, housenumber, place.postcode, town) : [place.street, housenumber].filter(Boolean).join(" "));
  const cuisine = place.cuisine ? cuisineLabel(place.cuisine, lang) : null;
  return [kindLabel(place, lang), where || null, cuisine].filter(Boolean).join(" · ");
}

export function restaurantsByCity(places: Restaurant[] = restaurantSnapshot.places): { city: string; places: Restaurant[] }[] {
  const groups = new Map<string, Restaurant[]>();
  for (const place of places) {
    const city = placeName(place.city) ?? "";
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
