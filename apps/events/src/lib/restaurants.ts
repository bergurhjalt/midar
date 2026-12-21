import snapshot from "../data/restaurants.json";
import type { Lang } from "./i18n";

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
  lat: number | null;
  lon: number | null;
};

export const restaurantSnapshot = snapshot as {
  source: string;
  license: string;
  extracted: string;
  via: string;
  places: Restaurant[];
};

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

/** Translate a stored cuisine tag. An unknown tag stays readable and is not guessed. */
export function cuisineLabel(raw: string, lang: Lang): string {
  return raw
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const known = CUISINE[part.toLowerCase()];
      if (known) return known[lang];
      return part.replaceAll("_", " ");
    })
    .join(", ");
}

/** One line from facts the OpenStreetMap tags actually contain. */
export function restaurantLine(place: Restaurant, lang: Lang): string {
  const street = [place.street, place.housenumber].filter(Boolean).join(" ");
  const where = [street || null, place.postcode, place.city].filter(Boolean).join(", ");
  const cuisine = place.cuisine ? cuisineLabel(place.cuisine, lang) : null;
  const kind = lang === "en" ? "Restaurant" : "Veitingastaður";
  return [kind, where || null, cuisine].filter(Boolean).join(" · ");
}

export function restaurantsByCity(places: Restaurant[] = restaurantSnapshot.places): { city: string; places: Restaurant[] }[] {
  const groups = new Map<string, Restaurant[]>();
  for (const place of places) {
    const city = place.city?.trim() || "";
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
