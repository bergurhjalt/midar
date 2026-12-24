import type { Lang } from "@/lib/locale";
import { bookingAction, bookingUrl, type BookingAction } from "./booking";
import { isEnglishOnly } from "./text-lang";
import { filePicture, type Picture } from "./images";
import { sittingFits } from "./opening-hours";
import type { Restaurant } from "./restaurants";
import { slugForRestaurant } from "./restaurant-slug";
import { venuePoint } from "./venue-coords";
import { usablePoint, walkLabel as formatWalk, walkMinutes } from "./walk";
import { say } from "./say";

export type DateWhen = "ikvold" | "helgin" | "dagur";
export type DateVibe = "allt" | "romantiskt" | "virkt" | "menning" | "matur" | "notalegt";
export type DateBudget = "skiptir-ekki" | "med-verdi" | "an-verd";
export type DateIdea = "rigning" | "fyrsta" | null;

export type PlanEvent = {
  slug: string;
  title: string;
  categorySlug: string | null;
  venueName: string | null;
  venueCity: string | null;
  lat: number | null;
  lng: number | null;
  nextStart: string;
  ticketUrl: string | null;
  priceMin: number | null;
  priceMax: number | null;
  picture: Picture | null;
};

export type PlanStep = {
  kind: "restaurant" | "event";
  title: string;
  when: string | null;
  place: string | null;
  distanceKm: number | null;
  href: string;
  external: boolean;
  action: BookingAction | null;
};

export type EveningPlan = {
  id: string;
  titleIs: string;
  titleEn: string;
  /** Title in each site language. titleIs and titleEn stay for the Icelandic and English pages. */
  titles: Record<Lang, string>;
  /** The place named after the colon in titleIs, and "en" when the source only has an English name for it. */
  placeIs: string | null;
  placeIsLang: "en" | null;
  picture: Picture | null;
  eventTitle: string;
  categorySlug: string | null;
  priceMin: number | null;
  priceMax: number | null;
  walkKm: number | null;
  walkMin: number | null;
  steps: PlanStep[];
};

export type DateQuery = {
  when: DateWhen;
  day: string | null;
  vibe: DateVibe;
  area: string | null;
  budget: DateBudget;
  idea: DateIdea;
  swap: number;
};

const VIBE_CATEGORIES: Record<DateVibe, string[] | null> = {
  allt: null,
  romantiskt: ["tonlist", "leikhus", "syningar"],
  virkt: ["ithrottir"],
  menning: ["leikhus", "syningar", "tonlist", "kvikmyndir"],
  matur: null,
  notalegt: ["kvikmyndir", "syningar"],
};

const FOOD_IS: Record<string, string> = {
  pizza: "Pítsa",
  italian: "Pasta",
  italian_pizza: "Pítsa",
  sushi: "Sushi",
  japanese: "Sushi",
  indian: "Karrí",
  burger: "Borgari",
  fish: "Fiskur",
  seafood: "Sjávarfang",
  thai: "Taílenskur matur",
  mexican: "Mexíkóskur matur",
};
const FOOD_EN: Record<string, string> = {
  pizza: "Pizza",
  italian: "Pasta",
  italian_pizza: "Pizza",
  sushi: "Sushi",
  japanese: "Sushi",
  indian: "Curry",
  burger: "Burgers",
  fish: "Fish",
  seafood: "Seafood",
  thai: "Thai food",
  mexican: "Mexican food",
};

export function parseDateQuery(raw: Record<string, string | string[] | undefined>): DateQuery {
  const one = (key: string) => {
    const value = raw[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const whenRaw = one("hvenaer");
  const when: DateWhen = whenRaw === "helgin" || whenRaw === "dagur" ? whenRaw : "ikvold";
  const day = when === "dagur" && /^\d{4}-\d{2}-\d{2}$/.test(one("dagur") ?? "") ? one("dagur")! : null;
  const vibeRaw = one("vibe");
  const vibe: DateVibe = vibeRaw === "romantiskt" || vibeRaw === "virkt" || vibeRaw === "menning" || vibeRaw === "matur" || vibeRaw === "notalegt" ? vibeRaw : "allt";
  const budgetRaw = one("budget");
  const budget: DateBudget = budgetRaw === "med-verdi" || budgetRaw === "an-verd" ? budgetRaw : "skiptir-ekki";
  const ideaRaw = one("hugmynd");
  const idea: DateIdea = ideaRaw === "rigning" || ideaRaw === "fyrsta" ? ideaRaw : null;
  const swap = Math.max(0, Number(one("skipta") ?? 0) || 0);
  const area = one("svaedi")?.trim() || "Reykjavík";
  return { when, day: when === "dagur" ? day : null, vibe, area, budget, idea, swap };
}

export function dateQueryString(query: DateQuery): string {
  const params = new URLSearchParams();
  params.set("hvenaer", query.when);
  if (query.day) params.set("dagur", query.day);
  params.set("vibe", query.vibe);
  if (query.area) params.set("svaedi", query.area);
  if (query.budget !== "skiptir-ekki") params.set("budget", query.budget);
  if (query.idea) params.set("hugmynd", query.idea);
  if (query.swap) params.set("skipta", String(query.swap));
  return params.toString();
}

function km(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const toRad = (n: number) => (n * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function sameArea(city: string | null, area: string | null): boolean {
  if (!area) return true;
  return (city ?? "").toLocaleLowerCase("is").includes(area.toLocaleLowerCase("is"));
}

function eventFits(event: PlanEvent, query: DateQuery): boolean {
  if (!sameArea(event.venueCity, query.area)) return false;
  if (query.budget === "med-verdi" && !(typeof event.priceMin === "number" && event.priceMin > 0)) return false;
  if (query.budget === "an-verd" && typeof event.priceMin === "number" && event.priceMin > 0) return false;
  const indoor = ["kvikmyndir", "leikhus", "tonlist", "syningar"];
  if (query.idea === "rigning" && !indoor.includes(event.categorySlug ?? "")) return false;
  const allowed = query.idea === "fyrsta" ? ["kvikmyndir", "syningar", "tonlist"] : VIBE_CATEGORIES[query.vibe];
  if (allowed && !allowed.includes(event.categorySlug ?? "")) return false;
  return true;
}

export function hasBookingLink(place: Pick<Restaurant, "website" | "bookingUrl">): boolean {
  return Boolean(place.bookingUrl?.startsWith("https://") || bookingUrl(place.website));
}

function roundQuarter(date: Date): Date {
  const copy = new Date(date);
  const minutes = copy.getUTCMinutes();
  const rounded = Math.floor(minutes / 15) * 15;
  copy.setUTCMinutes(rounded, 0, 0);
  return copy;
}

/** A dinner start before the event, inside stated hours when those hours can be read. */
export function dinnerBefore(eventStart: Date, hours: string | null): Date | null {
  const eventMs = eventStart.getTime();
  for (const lead of [90, 105, 120, 75, 150]) {
    const candidate = roundQuarter(new Date(eventMs - lead * 60_000));
    if (candidate.getTime() >= eventMs - 45 * 60_000) continue;
    if (eventStart.getUTCHours() >= 17 && candidate.getUTCHours() < 17) continue;
    if (candidate.getUTCHours() < 16) continue;
    const fits = sittingFits(hours, candidate);
    if (fits === false) continue;
    return candidate;
  }
  return null;
}

export function walkLabel(minutes: number | null, lang: Lang): string | null {
  return formatWalk(minutes, lang);
}

function pointForEvent(event: PlanEvent): { lat: number; lng: number } | null {
  const verified = venuePoint(event.venueName);
  if (verified) return verified;
  if (usablePoint(event.lat, event.lng) && event.lng != null) return { lat: event.lat, lng: event.lng };
  return null;
}

function pointForPlace(place: Restaurant): { lat: number; lng: number } | null {
  if (usablePoint(place.lat, place.lon) && place.lon != null) return { lat: place.lat, lng: place.lon };
  return null;
}

function foodWord(cuisine: string | null, lang: Lang): string {
  const first = cuisine?.split(";")[0]?.trim().toLowerCase() ?? "";
  const english = FOOD_EN[first];
  if (lang === "is") return FOOD_IS[first] ?? say(lang, "Matur", "Dinner");
  if (english) return say(lang, FOOD_IS[first] ?? english, english);
  return say(lang, "Matur", "Dinner");
}

function eventWord(category: string | null, lang: Lang): string {
  if (category === "kvikmyndir") return say(lang, "bíó", "cinema");
  if (category === "tonlist") return say(lang, "tónleikar", "a concert");
  if (category === "leikhus") return say(lang, "leikhús", "theatre");
  if (category === "syningar") return say(lang, "sýning", "an exhibition");
  if (category === "ithrottir") return say(lang, "leikur", "a match");
  return say(lang, "viðburður", "a show");
}

function areaPhrase(place: Restaurant, lang: Lang): string {
  if (place.postcode === "101") return say(lang, "í miðbænum", "in the city centre");
  if (place.city) {
    if (lang === "is") return `: ${place.city}`;
    return say(lang, "í {city}", "in {city}", { city: place.city });
  }
  return "";
}

function planTitle(place: Restaurant, event: PlanEvent, lang: Lang): string {
  const food = foodWord(place.cuisine, lang);
  const show = eventWord(event.categorySlug, lang);
  const area = areaPhrase(place, lang);
  const joiner = say(lang, "og", "and");
  const where = event.venueName || place.name;
  const colon = lang === "zh" || lang === "ja" ? "：" : ": ";
  const pair = lang === "zh" || lang === "ja" ? `${food}${joiner}${show}` : `${food} ${joiner} ${show}`;
  // A colon before a name needs no declension ("Matur og bíó: Grasagarðurinn í Reykjavík"); "í miðbænum" is already dative.
  if (where) return `${pair}${colon}${where}`;
  return `${pair}${area.startsWith(":") || !area ? area : ` ${area}`}`;
}

/** Build up to three plans from real restaurants and real events. */
export function buildEveningPlans(restaurants: Restaurant[], events: PlanEvent[], query: DateQuery): EveningPlan[] {
  const places = restaurants.filter((place) => sameArea(place.city, query.area) && pointForPlace(place) && hasBookingLink(place));
  const nameCount = new Map<string, number>();
  for (const place of places) nameCount.set(place.name, (nameCount.get(place.name) ?? 0) + 1);
  const shows = events.filter((event) => eventFits(event, query)).sort((a, b) => Number(Boolean(b.picture)) - Number(Boolean(a.picture)) || a.nextStart.localeCompare(b.nextStart));
  const pairs: { place: Restaurant; event: PlanEvent; distance: number | null; dinner: Date | null }[] = [];

  for (const event of shows) {
    const start = new Date(event.nextStart);
    const eventPoint = pointForEvent(event);
    if (!eventPoint) continue;
    let best: { place: Restaurant; distance: number | null; dinner: Date | null; bookable: boolean } | null = null;
    for (const place of places) {
      const dinner = dinnerBefore(start, place.openingHours);
      if (!dinner) continue;
      const placePoint = pointForPlace(place);
      if (!placePoint) continue;
      const distance = km(placePoint.lat, placePoint.lng, eventPoint.lat, eventPoint.lng);
      if (walkMinutes(placePoint.lat, placePoint.lng, eventPoint.lat, eventPoint.lng) > 25) continue;
      const provider = place.bookingProvider === "dineout" || place.bookingProvider === "noona";
      const bestProvider = best?.place.bookingProvider === "dineout" || best?.place.bookingProvider === "noona";
      if (!best || (provider && !bestProvider) || (provider === bestProvider && distance < (best.distance ?? 99))) best = { place, distance, dinner, bookable: true };
    }
    if (best) pairs.push({ place: best.place, event: { ...event, lat: eventPoint.lat, lng: eventPoint.lng }, distance: best.distance, dinner: best.dinner });
  }

  const unique: typeof pairs = [];
  const seen = new Set<string>();
  const ordered = [...pairs].sort((a, b) => Number(hasBookingLink(b.place)) - Number(hasBookingLink(a.place)) || a.event.nextStart.localeCompare(b.event.nextStart));
  for (const pair of ordered) {
    const titleKey = pair.event.title.toLocaleLowerCase("is");
    if (seen.has(pair.place.website) || seen.has(pair.event.slug) || seen.has(titleKey)) continue;
    seen.add(pair.place.website);
    seen.add(pair.event.slug);
    seen.add(titleKey);
    unique.push(pair);
  }
  const start = unique.length ? query.swap % unique.length : 0;
  const chosen = [...unique.slice(start), ...unique.slice(0, start)].slice(0, 3).sort((a, b) => Number(Boolean(b.event.picture)) - Number(Boolean(a.event.picture)));
  return chosen.map((pair, index) => {
    const slug = slugForRestaurant(pair.place);
    const branch = (nameCount.get(pair.place.name) ?? 0) > 1 && pair.place.street ? `${pair.place.name}, ${pair.place.street}` : pair.place.name;
    const placePoint = pointForPlace(pair.place);
    const eventPoint = pointForEvent(pair.event);
    const walkMin = placePoint && eventPoint ? walkMinutes(placePoint.lat, placePoint.lng, eventPoint.lat, eventPoint.lng) : null;
    const restaurantStep: PlanStep = {
      kind: "restaurant",
      title: branch,
      when: pair.dinner?.toISOString() ?? null,
      place: pair.place.name,
      distanceKm: pair.distance,
      href: slug ? `/matur-og-drykkur/${slug}` : pair.place.website,
      external: !slug,
      action: bookingAction(pair.place),
    };
    const eventStep: PlanStep = {
      kind: "event",
      title: pair.event.title,
      when: pair.event.nextStart,
      place: pair.event.venueName,
      distanceKm: pair.distance,
      href: pair.event.ticketUrl || `/vidburdir/${pair.event.slug}`,
      external: Boolean(pair.event.ticketUrl),
      action: null,
    };
    return {
      id: `${pair.place.website}-${pair.event.slug}-${index}`,
      titleIs: planTitle(pair.place, pair.event, "is"),
      titleEn: planTitle(pair.place, pair.event, "en"),
      titles: {
        is: planTitle(pair.place, pair.event, "is"),
        en: planTitle(pair.place, pair.event, "en"),
        de: planTitle(pair.place, pair.event, "de"),
        fr: planTitle(pair.place, pair.event, "fr"),
        es: planTitle(pair.place, pair.event, "es"),
        it: planTitle(pair.place, pair.event, "it"),
        pl: planTitle(pair.place, pair.event, "pl"),
        zh: planTitle(pair.place, pair.event, "zh"),
        ja: planTitle(pair.place, pair.event, "ja"),
      },
      placeIs: pair.event.venueName || pair.place.name || null,
      placeIsLang: isEnglishOnly(pair.event.venueName || pair.place.name) ? "en" : null,
      picture: filePicture(pair.place.image, `${pair.place.name} / ${pair.place.bookingProvider === "noona" ? "noona.is" : "dineout.is"}`) ?? pair.event.picture,
      eventTitle: pair.event.title,
      categorySlug: pair.event.categorySlug,
      priceMin: pair.event.priceMin,
      priceMax: pair.event.priceMax,
      walkKm: pair.distance,
      walkMin,
      steps: [restaurantStep, eventStep],
    };
  });
}
