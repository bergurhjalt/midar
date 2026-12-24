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

const CUISINE: Record<string, Record<Lang, string>> = {
  pizza: { is: "pítsa", en: "pizza", de: "Pizza", fr: "pizza", es: "pizza", it: "pizza", pl: "pizza", zh: "披萨", ja: "ピザ" },
  regional: { is: "svæðisbundinn matur", en: "regional food", de: "regionale Küche", fr: "cuisine régionale", es: "cocina regional", it: "cucina regionale", pl: "kuchnia regionalna", zh: "地方菜", ja: "郷土料理" },
  burger: { is: "borgari", en: "burger", de: "Burger", fr: "burger", es: "hamburguesa", it: "hamburger", pl: "burger", zh: "汉堡", ja: "バーガー" },
  fish: { is: "fiskur", en: "fish", de: "Fisch", fr: "poisson", es: "pescado", it: "pesce", pl: "ryba", zh: "鱼", ja: "魚" },
  seafood: { is: "sjávarfang", en: "seafood", de: "Meeresfrüchte", fr: "fruits de mer", es: "marisco", it: "frutti di mare", pl: "owoce morza", zh: "海鲜", ja: "シーフード" },
  international: { is: "alþjóðlegur matur", en: "international food", de: "internationale Küche", fr: "cuisine internationale", es: "cocina internacional", it: "cucina internazionale", pl: "kuchnia międzynarodowa", zh: "国际菜", ja: "各国料理" },
  local: { is: "staðbundinn matur", en: "local food", de: "lokale Küche", fr: "cuisine locale", es: "cocina local", it: "cucina locale", pl: "kuchnia lokalna", zh: "本地菜", ja: "地元料理" },
  fish_and_chips: { is: "fiskur og franskar", en: "fish and chips", de: "Fish and Chips", fr: "fish and chips", es: "pescado con patatas", it: "fish and chips", pl: "fish and chips", zh: "炸鱼薯条", ja: "フィッシュアンドチップス" },
  grill: { is: "grill", en: "grill", de: "Grill", fr: "grill", es: "parrilla", it: "grill", pl: "grill", zh: "烧烤", ja: "グリル" },
  sushi: { is: "sushi", en: "sushi", de: "Sushi", fr: "sushi", es: "sushi", it: "sushi", pl: "sushi", zh: "寿司", ja: "寿司" },
  steak_house: { is: "steikhús", en: "steak house", de: "Steakhouse", fr: "steakhouse", es: "asador", it: "steakhouse", pl: "stekownia", zh: "牛排馆", ja: "ステーキハウス" },
  sandwich: { is: "samloka", en: "sandwich", de: "Sandwich", fr: "sandwich", es: "sándwich", it: "sandwich", pl: "kanapka", zh: "三明治", ja: "サンドイッチ" },
  coffee_shop: { is: "kaffihús", en: "coffee shop", de: "Café", fr: "café", es: "cafetería", it: "caffè", pl: "kawiarnia", zh: "咖啡馆", ja: "カフェ" },
  salad: { is: "salat", en: "salad", de: "Salat", fr: "salade", es: "ensalada", it: "insalata", pl: "sałatka", zh: "沙拉", ja: "サラダ" },
  soup: { is: "súpa", en: "soup", de: "Suppe", fr: "soupe", es: "sopa", it: "zuppa", pl: "zupa", zh: "汤", ja: "スープ" },
  dessert: { is: "eftirréttur", en: "dessert", de: "Dessert", fr: "dessert", es: "postre", it: "dessert", pl: "deser", zh: "甜点", ja: "デザート" },
  chocolate: { is: "súkkulaði", en: "chocolate", de: "Schokolade", fr: "chocolat", es: "chocolate", it: "cioccolato", pl: "czekolada", zh: "巧克力", ja: "チョコレート" },
  fine_dining: { is: "fínn matur", en: "fine dining", de: "gehobene Küche", fr: "grande cuisine", es: "alta cocina", it: "alta cucina", pl: "wykwintna kuchnia", zh: "精致餐饮", ja: "高級料理" },
  kebab: { is: "kebab", en: "kebab", de: "Kebab", fr: "kebab", es: "kebab", it: "kebab", pl: "kebab", zh: "烤肉卷", ja: "ケバブ" },
  cake: { is: "kaka", en: "cake", de: "Kuchen", fr: "gâteau", es: "pastel", it: "torta", pl: "ciasto", zh: "蛋糕", ja: "ケーキ" },
  coffee: { is: "kaffi", en: "coffee", de: "Kaffee", fr: "café", es: "café", it: "caffè", pl: "kawa", zh: "咖啡", ja: "コーヒー" },
  diner: { is: "diner", en: "diner", de: "Diner", fr: "diner", es: "diner", it: "diner", pl: "diner", zh: "小餐馆", ja: "ダイナー" },
  fries: { is: "franskar", en: "fries", de: "Pommes", fr: "frites", es: "patatas fritas", it: "patatine", pl: "frytki", zh: "薯条", ja: "フライドポテト" },
  bistro: { is: "bistro", en: "bistro", de: "Bistro", fr: "bistrot", es: "bistró", it: "bistrot", pl: "bistro", zh: "小酒馆", ja: "ビストロ" },
  new_nordic_cuisine: { is: "ný norræn matargerð", en: "New Nordic", de: "Neue nordische Küche", fr: "Nouvelle cuisine nordique", es: "Nueva cocina nórdica", it: "Nuova cucina nordica", pl: "Nowa kuchnia nordycka", zh: "新北欧菜", ja: "新北欧料理" },
  chicken: { is: "kjúklingur", en: "chicken", de: "Hähnchen", fr: "poulet", es: "pollo", it: "pollo", pl: "kurczak", zh: "鸡肉", ja: "チキン" },
  noodle: { is: "núðlur", en: "noodles", de: "Nudeln", fr: "nouilles", es: "fideos", it: "noodles", pl: "makaron", zh: "面条", ja: "麺" },
  italian_pizza: { is: "ítölsk pítsa", en: "Italian pizza", de: "Italienische Pizza", fr: "Pizza italienne", es: "Pizza italiana", it: "Pizza italiana", pl: "Pizza włoska", zh: "意大利披萨", ja: "イタリアのピザ" },
  buffet: { is: "hlaðborð", en: "buffet", de: "Buffet", fr: "buffet", es: "bufé", it: "buffet", pl: "bufet", zh: "自助餐", ja: "ビュッフェ" },
  tapas: { is: "tapas", en: "tapas", de: "Tapas", fr: "tapas", es: "tapas", it: "tapas", pl: "tapas", zh: "塔帕斯", ja: "タパス" },
  fast_food: { is: "skyndibiti", en: "fast food", de: "Fast Food", fr: "restauration rapide", es: "comida rápida", it: "fast food", pl: "fast food", zh: "快餐", ja: "ファストフード" },
  bar_and_grill: { is: "bar og grill", en: "bar and grill", de: "Bar und Grill", fr: "bar et grill", es: "bar y parrilla", it: "bar e grill", pl: "bar i grill", zh: "酒吧烧烤", ja: "バーとグリル" },
  breakfast: { is: "morgunverður", en: "breakfast", de: "Frühstück", fr: "petit-déjeuner", es: "desayuno", it: "colazione", pl: "śniadanie", zh: "早餐", ja: "朝食" },
  barbecue: { is: "barbecue", en: "barbecue", de: "Barbecue", fr: "barbecue", es: "barbacoa", it: "barbecue", pl: "grill", zh: "烧烤", ja: "バーベキュー" },
  curry: { is: "karrí", en: "curry", de: "Curry", fr: "curry", es: "curry", it: "curry", pl: "curry", zh: "咖喱", ja: "カレー" },
  mediterranean: { is: "Miðjarðarhafsmatur", en: "Mediterranean food", de: "Mediterrane Küche", fr: "Cuisine méditerranéenne", es: "Cocina mediterránea", it: "Cucina mediterranea", pl: "Kuchnia śródziemnomorska", zh: "地中海菜", ja: "地中海料理" },
  turkish: { is: "Tyrkneskur matur", en: "Turkish food", de: "Türkische Küche", fr: "Cuisine turque", es: "Cocina turca", it: "Cucina turca", pl: "Kuchnia turecka", zh: "土耳其菜", ja: "トルコ料理" },
  italian: { is: "Ítalskur matur", en: "Italian food", de: "Italienische Küche", fr: "Cuisine italienne", es: "Cocina italiana", it: "Cucina italiana", pl: "Kuchnia włoska", zh: "意大利菜", ja: "イタリア料理" },
  indian: { is: "Indverskur matur", en: "Indian food", de: "Indische Küche", fr: "Cuisine indienne", es: "Cocina india", it: "Cucina indiana", pl: "Kuchnia indyjska", zh: "印度菜", ja: "インド料理" },
  thai: { is: "Taílenskur matur", en: "Thai food", de: "Thai-Küche", fr: "Cuisine thaïlandaise", es: "Cocina tailandesa", it: "Cucina thailandese", pl: "Kuchnia tajska", zh: "泰国菜", ja: "タイ料理" },
  japanese: { is: "Japanskur matur", en: "Japanese food", de: "Japanische Küche", fr: "Cuisine japonaise", es: "Cocina japonesa", it: "Cucina giapponese", pl: "Kuchnia japońska", zh: "日本菜", ja: "日本料理" },
  chinese: { is: "Kínverskur matur", en: "Chinese food", de: "Chinesische Küche", fr: "Cuisine chinoise", es: "Cocina china", it: "Cucina cinese", pl: "Kuchnia chińska", zh: "中国菜", ja: "中華料理" },
  mexican: { is: "Mexíkóskur matur", en: "Mexican food", de: "Mexikanische Küche", fr: "Cuisine mexicaine", es: "Cocina mexicana", it: "Cucina messicana", pl: "Kuchnia meksykańska", zh: "墨西哥菜", ja: "メキシコ料理" },
  american: { is: "Bandarískur matur", en: "American food", de: "Amerikanische Küche", fr: "Cuisine américaine", es: "Cocina estadounidense", it: "Cucina americana", pl: "Kuchnia amerykańska", zh: "美国菜", ja: "アメリカ料理" },
  asian: { is: "Asískur matur", en: "Asian food", de: "Asiatische Küche", fr: "Cuisine asiatique", es: "Cocina asiática", it: "Cucina asiatica", pl: "Kuchnia azjatycka", zh: "亚洲菜", ja: "アジア料理" },
  icelandic: { is: "Íslenskur matur", en: "Icelandic food", de: "Isländische Küche", fr: "Cuisine islandaise", es: "Cocina islandesa", it: "Cucina islandese", pl: "Kuchnia islandzka", zh: "冰岛菜", ja: "アイスランド料理" },
  vietnamese: { is: "Víetnamskur matur", en: "Vietnamese food", de: "Vietnamesische Küche", fr: "Cuisine vietnamienne", es: "Cocina vietnamita", it: "Cucina vietnamita", pl: "Kuchnia wietnamska", zh: "越南菜", ja: "ベトナム料理" },
  french: { is: "Franskur matur", en: "French food", de: "Französische Küche", fr: "Cuisine française", es: "Cocina francesa", it: "Cucina francese", pl: "Kuchnia francuska", zh: "法国菜", ja: "フランス料理" },
  ethiopian: { is: "Eþíópískur matur", en: "Ethiopian food", de: "Äthiopische Küche", fr: "Cuisine éthiopienne", es: "Cocina etíope", it: "Cucina etiope", pl: "Kuchnia etiopska", zh: "埃塞俄比亚菜", ja: "エチオピア料理" },
  peruvian: { is: "Perúskur matur", en: "Peruvian food", de: "Peruanische Küche", fr: "Cuisine péruvienne", es: "Cocina peruana", it: "Cucina peruviana", pl: "Kuchnia peruwiańska", zh: "秘鲁菜", ja: "ペルー料理" },
  latin: { is: "Suður-amerískur matur", en: "Latin American food", de: "Lateinamerikanische Küche", fr: "Cuisine latino-américaine", es: "Cocina latinoamericana", it: "Cucina latinoamericana", pl: "Kuchnia latynoamerykańska", zh: "拉丁美洲菜", ja: "ラテンアメリカ料理" },
  islandaise: { is: "Íslenskur matur", en: "Icelandic food", de: "Isländische Küche", fr: "Cuisine islandaise", es: "Cocina islandesa", it: "Cucina islandese", pl: "Kuchnia islandzka", zh: "冰岛菜", ja: "アイスランド料理" },
};

/** Adjective forms already agreed with the cuisine noun, used only when several cuisines are joined. */
const CUISINE_JOIN: Record<string, Record<Lang, string>> = {
  mediterranean: { is: "miðjarðarhafs", en: "Mediterranean", de: "mediterrane", fr: "méditerranéenne", es: "mediterránea", it: "mediterranea", pl: "śródziemnomorska", zh: "地中海", ja: "地中海" },
  turkish: { is: "tyrkneskur", en: "Turkish", de: "türkische", fr: "turque", es: "turca", it: "turca", pl: "turecka", zh: "土耳其", ja: "トルコ" },
  italian: { is: "ítalskur", en: "Italian", de: "italienische", fr: "italienne", es: "italiana", it: "italiana", pl: "włoska", zh: "意大利", ja: "イタリア" },
  indian: { is: "indverskur", en: "Indian", de: "indische", fr: "indienne", es: "india", it: "indiana", pl: "indyjska", zh: "印度", ja: "インド" },
  thai: { is: "taílenskur", en: "Thai", de: "Thai", fr: "thaïlandaise", es: "tailandesa", it: "thailandese", pl: "tajska", zh: "泰国", ja: "タイ" },
  japanese: { is: "japanskur", en: "Japanese", de: "japanische", fr: "japonaise", es: "japonesa", it: "giapponese", pl: "japońska", zh: "日本", ja: "日本" },
  chinese: { is: "kínverskur", en: "Chinese", de: "chinesische", fr: "chinoise", es: "china", it: "cinese", pl: "chińska", zh: "中国", ja: "中国" },
  mexican: { is: "mexíkóskur", en: "Mexican", de: "mexikanische", fr: "mexicaine", es: "mexicana", it: "messicana", pl: "meksykańska", zh: "墨西哥", ja: "メキシコ" },
  american: { is: "bandarískur", en: "American", de: "amerikanische", fr: "américaine", es: "estadounidense", it: "americana", pl: "amerykańska", zh: "美国", ja: "アメリカ" },
  asian: { is: "asískur", en: "Asian", de: "asiatische", fr: "asiatique", es: "asiática", it: "asiatica", pl: "azjatycka", zh: "亚洲", ja: "アジア" },
  icelandic: { is: "íslenskur", en: "Icelandic", de: "isländische", fr: "islandaise", es: "islandesa", it: "islandese", pl: "islandzka", zh: "冰岛", ja: "アイスランド" },
  vietnamese: { is: "víetnamskur", en: "Vietnamese", de: "vietnamesische", fr: "vietnamienne", es: "vietnamita", it: "vietnamita", pl: "wietnamska", zh: "越南", ja: "ベトナム" },
  french: { is: "franskur", en: "French", de: "französische", fr: "française", es: "francesa", it: "francese", pl: "francuska", zh: "法国", ja: "フランス" },
  ethiopian: { is: "eþíópískur", en: "Ethiopian", de: "äthiopische", fr: "éthiopienne", es: "etíope", it: "etiope", pl: "etiopska", zh: "埃塞俄比亚", ja: "エチオピア" },
  peruvian: { is: "perúskur", en: "Peruvian", de: "peruanische", fr: "péruvienne", es: "peruana", it: "peruviana", pl: "peruwiańska", zh: "秘鲁", ja: "ペルー" },
  latin: { is: "suður-amerískur", en: "Latin American", de: "lateinamerikanische", fr: "latino-américaine", es: "latinoamericana", it: "latinoamericana", pl: "latynoamerykańska", zh: "拉丁美洲", ja: "ラテンアメリカ" },
  islandaise: { is: "íslenskur", en: "Icelandic", de: "isländische", fr: "islandaise", es: "islandesa", it: "islandese", pl: "islandzka", zh: "冰岛", ja: "アイスランド" },
};

const CUISINE_FRAME: Record<Lang, string> = { is: "{list} matur", en: "{list} food", de: "{list} Küche", fr: "Cuisine {list}", es: "Cocina {list}", it: "Cucina {list}", pl: "Kuchnia {list}", zh: "{list}菜", ja: "{list}料理" };
const AND: Record<Lang, string> = { is: " og ", en: " and ", de: " und ", fr: " et ", es: " y ", it: " e ", pl: " i ", zh: "和", ja: "と" };


/** Translate a stored cuisine tag. An unknown tag stays readable and is not guessed. */
export function cuisineLabel(raw: string, lang: Lang): string {
  return cuisinePhrase(raw, lang);
}

function joinCuisine(parts: string[], lang: Lang): string {
  if (parts.length <= 1) return parts[0] ?? "";
  const comma = lang === "zh" || lang === "ja" ? "、" : ", ";
  return `${parts.slice(0, -1).join(comma)}${AND[lang]}${parts.at(-1)}`;
}

/** A readable cuisine line. National cuisines are stored as a full phrase in each language. */
export function cuisinePhrase(raw: string, lang: Lang): string {
  const keys = raw.split(";").map((part) => part.trim().toLowerCase()).filter(Boolean);
  if (keys.length === 0) return "";
  const nations = keys.filter((key) => key in CUISINE_JOIN);
  const dishes = keys.filter((key) => !(key in CUISINE_JOIN));
  const bits: string[] = [];
  if (nations.length === 1 && dishes.length === 0) bits.push(CUISINE[nations[0]!]![lang]);
  else if (nations.length > 1 && dishes.length === 0) {
    bits.push(CUISINE_FRAME[lang].replace("{list}", joinCuisine(nations.map((key) => CUISINE_JOIN[key]![lang]), lang)));
  } else {
    for (const key of keys) {
      const known = CUISINE[key];
      bits.push(known ? known[lang] : key.replaceAll("_", " "));
    }
  }
  const joined = dishes.length || nations.length <= 1 ? joinCuisine(bits, lang) : bits[0]!;
  const phrase = lang === "fr" || lang === "es" || lang === "it" ? joined.replace(/(^|\s(?:et|y|e)\s)(\p{Lu})/gu, (match, lead: string, letter: string, offset: number) => (offset === 0 ? match : `${lead}${letter.toLocaleLowerCase(lang)}`)) : joined;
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
  if (lang === "pl") {
    const rule = new Intl.PluralRules("pl").select(count);
    const word = rule === "one" ? "lokalizacja" : rule === "few" ? "lokalizacje" : "lokalizacji";
    return `${count} ${word}`;
  }
  const words = { en: ["location", "locations"], de: ["Standort", "Standorte"], fr: ["adresse", "adresses"], es: ["ubicación", "ubicaciones"], it: ["sede", "sedi"], zh: ["个地点", "个地点"], ja: ["か所", "か所"] } as const;
  const pair = words[lang as keyof typeof words];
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
