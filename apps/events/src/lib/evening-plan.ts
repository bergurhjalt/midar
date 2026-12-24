import { bookingAction, type BookingAction } from "./booking";
import { barsCafesSnapshot, type OsmBarCafe } from "./bars-cafes";
import { isCuratedHoliday } from "./holidays";
import { formatOpeningHours, sittingFits } from "./opening-hours";
import { restaurantSnapshot, type Restaurant } from "./restaurants";
import { slugForRestaurant } from "./restaurant-slug";
import { venuePoint } from "./venue-coords";
import { usablePoint, walkLabel, walkMinutes } from "./walk";
import { committedRestaurant } from "./image-manifest";
import { filePicture } from "./images";
import type { Lang } from "./i18n";
import type { Picture } from "./images";

export const DINNER_MINUTES = 90;
export const DINNER_BUFFER_MINUTES = 15;
export const AFTER_MINUTES = 45;
export const WALK_LIMIT_MINUTES = 20;
export const FALLBACK_RUNTIME_MINUTES = 120;
export const DEFAULT_ALL_DAY_START = "19:00";
export const PAST_AFTER_MS = 3 * 60 * 60 * 1000;

export type HoursState = "open" | "unknown";

export type PlanPlace = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  openingHours: string | null;
  hoursState: HoursState;
  hoursLabel: string | null;
  walkMin: number;
  href: string | null;
  action: BookingAction | null;
  picture: Picture | null;
  pictureCredit: string | null;
};

export type EveningQuery = {
  syning: string | null;
  byrjar: string | null;
  dagur: string | null;
  matur: string | null;
  eftir: string | null;
};

export type PlanOccurrence = {
  startsAt: Date;
  endsAt: Date | null;
  allDay: boolean;
  status: "scheduled" | "cancelled" | "postponed" | "sold_out";
  priceMin: number | null;
  priceMax: number | null;
  ticketUrl: string | null;
};

export type PlanEventInput = {
  slug: string;
  title: string;
  kind: string;
  venueName: string | null;
  lat: number | null;
  lng: number | null;
  ticketUrl: string | null;
  priceMin: number | null;
  priceMax: number | null;
  picture: Picture | null;
  runtimeMinutes: number | null;
  occurrences: PlanOccurrence[];
};

export type ChosenShowing = {
  occurrence: PlanOccurrence;
  start: Date;
  allDay: boolean;
  suggestedStart: boolean;
};

export type EveningPlanResult =
  | { kind: "missing" }
  | { kind: "past"; nextStart: Date | null; slug: string }
  | {
      kind: "plan";
      event: PlanEventInput;
      showing: ChosenShowing;
      dinner: PlanPlace | null;
      after: PlanPlace | null;
      dinnerStart: Date | null;
      dinnerEnd: Date | null;
      eventEnd: Date;
      eventEndEstimated: boolean;
      afterStart: Date | null;
      afterEnd: Date | null;
      dinnerWalk: number | null;
      afterWalk: number | null;
      noVenuePoint: boolean;
      dinnerFallback: boolean;
      afterFallback: boolean;
      dinnerPool: PlanPlace[];
      afterPool: PlanPlace[];
    };

const DINNER_KINDS = new Set(["bakari", "kaffihus", "bar"]);

export function inIceland(lat: number | null | undefined, lon: number | null | undefined): boolean {
  return typeof lat === "number" && typeof lon === "number" && lat >= 63 && lat <= 67 && lon >= -25 && lon <= -13;
}

export function foldName(value: string): string {
  return value.toLocaleLowerCase("is").replace(/[^a-z0-9áéíóúýþæðö]+/gi, "");
}

export function parseEveningQuery(raw: Record<string, string | string[] | undefined>): EveningQuery {
  const one = (key: string) => {
    const value = raw[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const syning = one("syning")?.trim() || null;
  const byrjarRaw = one("byrjar")?.trim() || null;
  const byrjar = byrjarRaw && /^\d{2}:\d{2}$/.test(byrjarRaw) ? byrjarRaw : null;
  const dagurRaw = one("dagur")?.trim() || null;
  const isoDay = dagurRaw && /^\d{4}-\d{2}-\d{2}$/.test(dagurRaw) ? dagurRaw : null;
  const isDay = dagurRaw && /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(dagurRaw);
  const dagur = isoDay ?? (isDay ? `${isDay[3]}-${isDay[2]}-${isDay[1]}` : null);
  return {
    syning: syning && !Number.isNaN(Date.parse(syning)) ? syning : null,
    byrjar,
    dagur,
    matur: one("matur")?.trim() || null,
    eftir: one("eftir")?.trim() || null,
  };
}

export function eveningQueryString(query: Partial<EveningQuery>): string {
  const params = new URLSearchParams();
  if (query.syning) params.set("syning", query.syning);
  if (query.dagur) params.set("dagur", query.dagur);
  if (query.byrjar) params.set("byrjar", query.byrjar);
  if (query.matur) params.set("matur", query.matur);
  if (query.eftir) params.set("eftir", query.eftir);
  return params.toString();
}

export function eveningPath(slug: string, query: Partial<EveningQuery> = {}): string {
  const q = eveningQueryString(query);
  return q ? `/kvoldid-thitt/${slug}?${q}` : `/kvoldid-thitt/${slug}`;
}

/** Dinner starts 90 minutes plus a 15 minute buffer plus the walk before the event, rounded down to 15 minutes. */
export function dinnerStartAt(eventStart: Date, walkMin: number): Date {
  const raw = eventStart.getTime() - (walkMin + DINNER_BUFFER_MINUTES + DINNER_MINUTES) * 60_000;
  const date = new Date(raw);
  const minutes = date.getUTCMinutes();
  date.setUTCMinutes(Math.floor(minutes / 15) * 15, 0, 0);
  return date;
}

export function roundUpToFive(date: Date): Date {
  const copy = new Date(date);
  const minutes = copy.getUTCMinutes();
  const extra = (5 - (minutes % 5)) % 5;
  if (extra === 0 && copy.getUTCSeconds() === 0 && copy.getUTCMilliseconds() === 0) return copy;
  copy.setUTCMinutes(minutes + extra, 0, 0);
  return copy;
}

export function eventEndAt(start: Date, endsAt: Date | null, runtimeMinutes: number | null): { end: Date; estimated: boolean } {
  if (endsAt && endsAt.getTime() > start.getTime()) return { end: endsAt, estimated: false };
  if (runtimeMinutes && runtimeMinutes > 0) return { end: new Date(start.getTime() + runtimeMinutes * 60_000), estimated: false };
  return { end: new Date(start.getTime() + FALLBACK_RUNTIME_MINUTES * 60_000), estimated: true };
}

export function afterStartAt(eventEnd: Date, walkMin: number): Date {
  return roundUpToFive(new Date(eventEnd.getTime() + walkMin * 60_000));
}

export function hoursForDay(raw: string | null | undefined, when: Date): string | null {
  if (!raw) return null;
  if (isCuratedHoliday(when.toISOString().slice(0, 10))) return null;
  return raw;
}

function pointOf(lat: number | null | undefined, lon: number | null | undefined): { lat: number; lng: number } | null {
  if (!usablePoint(lat, lon) || lon == null) return null;
  if (!inIceland(lat, lon)) return null;
  return { lat, lng: lon };
}

export function eventPoint(event: Pick<PlanEventInput, "venueName" | "lat" | "lng">): { lat: number; lng: number } | null {
  const verified = venuePoint(event.venueName);
  if (verified && usablePoint(verified.lat, verified.lng) && inIceland(verified.lat, verified.lng)) return { lat: verified.lat, lng: verified.lng };
  return pointOf(event.lat, event.lng);
}

function hoursState(raw: string | null, when: Date, minutes: number): HoursState | "closed" {
  const hours = hoursForDay(raw, when);
  const fits = sittingFits(hours, when, minutes);
  if (fits === true) return "open";
  if (fits === false) return "closed";
  return "unknown";
}

function rankPlaces(places: PlanPlace[]): PlanPlace[] {
  return [...places].sort((a, b) => {
    const open = Number(b.hoursState === "open") - Number(a.hoursState === "open");
    if (open) return open;
    if (a.walkMin !== b.walkMin) return a.walkMin - b.walkMin;
    return a.id.localeCompare(b.id);
  });
}

function osmHoursByName(): Map<string, string> {
  const map = new Map<string, string>();
  for (const place of restaurantSnapshot.places) {
    if (place.openingHours) map.set(foldName(place.name), place.openingHours);
  }
  for (const place of barsCafesSnapshot.places) {
    if (place.openingHours) map.set(foldName(place.name), place.openingHours);
  }
  return map;
}

function restaurantHours(place: Restaurant, osm: Map<string, string>): string | null {
  return place.openingHours ?? osm.get(foldName(place.name)) ?? null;
}

function isDinnerRestaurant(place: Restaurant): boolean {
  if (place.kind && DINNER_KINDS.has(place.kind)) return false;
  const book = place.bookingProvider === "dineout" || place.bookingProvider === "noona" || Boolean(place.bookingUrl?.startsWith("https://"));
  return book;
}

export function dinnerCandidates(event: PlanEventInput, start: Date, restaurants: Restaurant[] = restaurantSnapshot.places): PlanPlace[] {
  const venue = eventPoint(event);
  if (!venue) return [];
  const osm = osmHoursByName();
  const found: PlanPlace[] = [];
  for (const place of restaurants) {
    if (!isDinnerRestaurant(place)) continue;
    const point = pointOf(place.lat, place.lon);
    if (!point) continue;
    const walkMin = walkMinutes(point.lat, point.lng, venue.lat, venue.lng);
    if (walkMin > WALK_LIMIT_MINUTES) continue;
    const dinnerStart = dinnerStartAt(start, walkMin);
    const hours = restaurantHours(place, osm);
    const state = hoursState(hours, dinnerStart, DINNER_MINUTES);
    if (state === "closed") continue;
    const slug = slugForRestaurant(place);
    const picture = filePicture(place.image ?? committedRestaurant(place.id), `${place.name} / ${place.bookingProvider === "noona" ? "noona.is" : "dineout.is"}`);
    found.push({
      id: place.id,
      name: place.name,
      lat: point.lat,
      lng: point.lng,
      openingHours: hours,
      hoursState: state,
      hoursLabel: state === "open" ? formatOpeningHours(hours, "is", dinnerStart) : null,
      walkMin,
      href: slug ? `/matur-og-drykkur/${slug}` : place.bookingUrl ?? place.website,
      action: bookingAction(place),
      picture,
      pictureCredit: picture?.credit ?? null,
    });
  }
  return rankPlaces(found);
}

type AfterSource = {
  id: string;
  name: string;
  lat: number | null;
  lon: number | null;
  openingHours: string | null;
  website: string | null;
  bookingUrl?: string | null;
  bookingProvider?: "dineout" | "noona" | null;
  phone?: string | null;
  kind?: Restaurant["kind"];
};

function afterSources(restaurants: Restaurant[], osmPlaces: OsmBarCafe[]): AfterSource[] {
  const osm = osmHoursByName();
  const out: AfterSource[] = [];
  const seen = new Set<string>();
  for (const place of restaurants) {
    if (place.kind !== "bar" && place.kind !== "kaffihus") continue;
    seen.add(foldName(place.name));
    out.push({
      id: place.id,
      name: place.name,
      lat: place.lat,
      lon: place.lon,
      openingHours: restaurantHours(place, osm),
      website: place.website,
      bookingUrl: place.bookingUrl,
      bookingProvider: place.bookingProvider,
      phone: place.phone,
      kind: place.kind,
    });
  }
  for (const place of osmPlaces) {
    if (seen.has(foldName(place.name))) continue;
    out.push({
      id: place.id || `osm:${foldName(place.name)}:${place.lat},${place.lon}`,
      name: place.name,
      lat: place.lat,
      lon: place.lon,
      openingHours: place.openingHours,
      website: place.website,
    });
  }
  return out;
}

export function afterCandidates(
  event: PlanEventInput,
  eventEnd: Date,
  restaurants: Restaurant[] = restaurantSnapshot.places,
  osmPlaces: OsmBarCafe[] = barsCafesSnapshot.places,
): PlanPlace[] {
  const venue = eventPoint(event);
  if (!venue) return [];
  const found: PlanPlace[] = [];
  for (const place of afterSources(restaurants, osmPlaces)) {
    const point = pointOf(place.lat, place.lon);
    if (!point) continue;
    const walkMin = walkMinutes(point.lat, point.lng, venue.lat, venue.lng);
    if (walkMin > WALK_LIMIT_MINUTES) continue;
    const start = afterStartAt(eventEnd, walkMin);
    const state = hoursState(place.openingHours, start, AFTER_MINUTES);
    if (state === "closed") continue;
    const action = bookingAction({
      website: place.website ?? "",
      phone: place.phone ?? null,
      bookingUrl: place.bookingUrl,
      bookingProvider: place.bookingProvider,
    });
    found.push({
      id: place.id,
      name: place.name,
      lat: point.lat,
      lng: point.lng,
      openingHours: place.openingHours,
      hoursState: state,
      hoursLabel: state === "open" ? formatOpeningHours(place.openingHours, "is", start) : null,
      walkMin,
      href: place.website,
      action,
      picture: null,
      pictureCredit: null,
    });
  }
  return rankPlaces(found);
}

export function pickCandidate(pool: PlanPlace[], requested: string | null): { place: PlanPlace | null; fallback: boolean } {
  if (pool.length === 0) return { place: null, fallback: false };
  if (!requested) return { place: pool[0]!, fallback: false };
  const hit = pool.find((place) => place.id === requested);
  if (hit) return { place: hit, fallback: false };
  return { place: pool[0]!, fallback: true };
}

export function nextCandidate(pool: PlanPlace[], currentId: string | null): PlanPlace | null {
  if (pool.length === 0) return null;
  const index = Math.max(0, pool.findIndex((place) => place.id === currentId));
  return pool[(index + 1) % pool.length]!;
}

function parseClock(day: string, clock: string): Date {
  return new Date(`${day}T${clock}:00.000Z`);
}

export function chooseShowing(event: PlanEventInput, query: EveningQuery, now: Date): ChosenShowing | "past" | null {
  const allDayKind = event.kind === "exhibition" || event.kind === "programme";
  if (query.syning) {
    const wanted = new Date(query.syning).getTime();
    const hit = event.occurrences.find((o) => o.startsAt.getTime() === wanted);
    if (!hit) return event.occurrences.length ? chooseShowing(event, { ...query, syning: null }, now) : null;
    if (hit.status === "cancelled" || hit.startsAt.getTime() < now.getTime() - PAST_AFTER_MS) return "past";
    if (hit.allDay || allDayKind) {
      const day = query.dagur ?? hit.startsAt.toISOString().slice(0, 10);
      const clock = query.byrjar ?? DEFAULT_ALL_DAY_START;
      return { occurrence: hit, start: parseClock(day, clock), allDay: true, suggestedStart: !query.byrjar };
    }
    return { occurrence: hit, start: hit.startsAt, allDay: false, suggestedStart: false };
  }
  const upcoming = event.occurrences.filter((o) => o.status !== "cancelled" && o.startsAt.getTime() >= now.getTime() - PAST_AFTER_MS);
  const next = upcoming[0] ?? null;
  if (!next) return event.occurrences.length ? "past" : null;
  if (next.status === "cancelled" || next.startsAt.getTime() < now.getTime() - PAST_AFTER_MS) return "past";
  if (next.allDay || allDayKind) {
    const day = query.dagur ?? next.startsAt.toISOString().slice(0, 10);
    const clock = query.byrjar ?? DEFAULT_ALL_DAY_START;
    return { occurrence: next, start: parseClock(day, clock), allDay: true, suggestedStart: !query.byrjar };
  }
  return { occurrence: next, start: next.startsAt, allDay: false, suggestedStart: false };
}

export function nextShowingAfter(event: PlanEventInput, now: Date): Date | null {
  const next = event.occurrences.find((o) => o.status !== "cancelled" && o.startsAt.getTime() >= now.getTime() - PAST_AFTER_MS);
  return next?.startsAt ?? null;
}

export function buildEveningPlan(
  event: PlanEventInput | null,
  query: EveningQuery,
  now = new Date(),
  restaurants: Restaurant[] = restaurantSnapshot.places,
  osmPlaces: OsmBarCafe[] = barsCafesSnapshot.places,
): EveningPlanResult {
  if (!event) return { kind: "missing" };
  const showing = chooseShowing(event, query, now);
  if (showing === "past") return { kind: "past", nextStart: nextShowingAfter(event, now), slug: event.slug };
  if (!showing) return { kind: "past", nextStart: null, slug: event.slug };

  const venue = eventPoint(event);
  const { end, estimated } = eventEndAt(showing.start, showing.occurrence.endsAt, event.runtimeMinutes);
  if (!venue) {
    return {
      kind: "plan",
      event,
      showing,
      dinner: null,
      after: null,
      dinnerStart: null,
      dinnerEnd: null,
      eventEnd: end,
      eventEndEstimated: estimated,
      afterStart: null,
      afterEnd: null,
      dinnerWalk: null,
      afterWalk: null,
      noVenuePoint: true,
      dinnerFallback: false,
      afterFallback: false,
      dinnerPool: [],
      afterPool: [],
    };
  }

  const dinnerPool = dinnerCandidates(event, showing.start, restaurants);
  const afterPool = afterCandidates(event, end, restaurants, osmPlaces);
  const dinnerPick = pickCandidate(dinnerPool, query.matur);
  const afterPick = pickCandidate(afterPool, query.eftir);
  const dinner = dinnerPick.place;
  const after = afterPick.place;
  const dinnerStart = dinner ? dinnerStartAt(showing.start, dinner.walkMin) : null;
  const afterStart = after ? afterStartAt(end, after.walkMin) : null;
  return {
    kind: "plan",
    event,
    showing,
    dinner,
    after,
    dinnerStart,
    dinnerEnd: dinnerStart ? new Date(dinnerStart.getTime() + DINNER_MINUTES * 60_000) : null,
    eventEnd: end,
    eventEndEstimated: estimated,
    afterStart,
    afterEnd: afterStart ? new Date(afterStart.getTime() + AFTER_MINUTES * 60_000) : null,
    dinnerWalk: dinner?.walkMin ?? null,
    afterWalk: after?.walkMin ?? null,
    noVenuePoint: false,
    dinnerFallback: dinnerPick.fallback,
    afterFallback: afterPick.fallback,
    dinnerPool,
    afterPool,
  };
}

export function hoursLine(place: PlanPlace, lang: Lang, when: Date): string {
  if (place.hoursState === "open") {
    return formatOpeningHours(place.openingHours, lang, when) ?? (lang === "en" ? "Opening hours UNCONFIRMED" : "Opnunartími ÓSTAÐFEST");
  }
  return lang === "en" ? "Opening hours UNCONFIRMED" : "Opnunartími ÓSTAÐFEST";
}

export function walkLine(minutes: number | null, lang: Lang): string | null {
  return walkLabel(minutes, lang);
}

export function swapHref(slug: string, query: EveningQuery, dinnerId: string | null, afterId: string | null): string {
  return eveningPath(slug, { ...query, matur: dinnerId, eftir: afterId });
}
