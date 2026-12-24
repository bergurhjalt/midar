import { bookingAction, type BookingAction } from "./booking";
import { barsCafesSnapshot, type OsmBarCafe } from "./bars-cafes";
import { isCuratedHoliday } from "./holidays";
import { formatOpeningHours, sittingFits } from "./opening-hours";
import { restaurantSnapshot, type Restaurant } from "./restaurants";
import { slugForRestaurant } from "./restaurant-slug";
import { slugify } from "./slug";
import { venuePoint } from "./venue-coords";
import { usablePoint, walkLabel, walkMinutes } from "./walk";
import { committedRestaurant } from "./image-manifest";
import { filePicture } from "./images";
import type { Lang } from "./i18n";
import type { Picture } from "./images";
import { addDays, parseDay, reykjavikDay } from "./time";
import { say } from "./say";

export const DINNER_MINUTES = 90;
export const DINNER_BUFFER_MINUTES = 15;
export const AFTER_MINUTES = 45;
export const WALK_LIMIT_MINUTES = 20;
export const FALLBACK_RUNTIME_MINUTES = 120;
export const DEFAULT_ALL_DAY_START = "19:00";
/** A visit with no fixed start lasts this long, so a 17:00 close suggests 15:30. */
export const VISIT_MINUTES = 90;
/** An occurrence at least this long is that day's opening hours, not a show start. */
export const OPENING_WINDOW_MINUTES = 4 * 60;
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
  bookingUrl?: string | null;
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
  categorySlug: string | null;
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
  /** No fixed start and no hours for the chosen day. The clock time is not invented. */
  timeUnconfirmed: boolean;
  /** That day's source window, when the occurrence is opening hours rather than a show. */
  hoursOpen: Date | null;
  hoursClose: Date | null;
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
      beforeKind: "dinner" | "lunch";
      afterEmpty: "none-nearby" | "closed" | null;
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

/** An end belongs to this visit only when it is after the start and on the same day, or just after midnight. */
export function endOnChosenDay(start: Date, endsAt: Date | null): Date | null {
  if (!endsAt || endsAt.getTime() <= start.getTime()) return null;
  const sameDay = reykjavikDay(endsAt) === reykjavikDay(start);
  const justAfterMidnight = endsAt.getTime() - start.getTime() <= 6 * 60 * 60 * 1000;
  return sameDay || justAfterMidnight ? endsAt : null;
}

export function eventEndAt(start: Date, endsAt: Date | null, runtimeMinutes: number | null): { end: Date; estimated: boolean } {
  const onDay = endOnChosenDay(start, endsAt);
  if (onDay) return { end: onDay, estimated: false };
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

function foldSlug(value: string): string {
  return slugify(value).replace(/-/g, "");
}

/** The booking URL names this place: its own site, or a Dineout or Noona slug that matches the name. */
export function bookingMatchesPlace(name: string, bookingUrl: string | null | undefined): boolean {
  if (!bookingUrl?.startsWith("https://")) return false;
  let url: URL;
  try {
    url = new URL(bookingUrl);
  } catch {
    return false;
  }
  const place = foldSlug(name);
  if (!place) return false;
  const host = url.hostname.replace(/^www\./, "").replace(/[^a-z0-9]/g, "");
  if (place.length >= 5 && host.includes(place)) return true;
  const parts = url.pathname.split("/").filter((part) => part && part !== "is" && part !== "en" && part !== "giftcards" && part !== "giftcard");
  const rawSlug = parts.at(-1) ?? "";
  let slug = rawSlug;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {
    // Keep the raw path segment when it is not valid percent-encoding.
  }
  const book = foldSlug(slug.replace(/-/g, " "));
  if (!book || book === "restaurant" || book === "book" || book === "panta") return false;
  if (place === book) return true;
  const shorter = place.length <= book.length ? place : book;
  const longer = place.length <= book.length ? book : place;
  if (shorter.length >= 4 && longer.includes(shorter)) return true;
  return name
    .split(/[^\p{L}\p{N}]+/u)
    .map((token) => foldSlug(token))
    .some((token) => token.length >= 5 && book.includes(token));
}

function isDinnerRestaurant(place: Restaurant): boolean {
  if (place.kind && DINNER_KINDS.has(place.kind)) return false;
  return bookingMatchesPlace(place.name, place.bookingUrl);
}

function isLunchPlace(place: Restaurant): boolean {
  if (place.kind === "bar") return false;
  if (place.kind === "kaffihus" || place.kind === "bakari") return true;
  return bookingMatchesPlace(place.name, place.bookingUrl);
}

/** Same venue listed twice, e.g. North and North Restaurant, keeps the first ranked row. */
export function placeIdentity(place: Pick<PlanPlace, "name" | "lat" | "lng"> & { bookingUrl?: string | null }): string {
  if (place.bookingUrl && bookingMatchesPlace(place.name, place.bookingUrl)) {
    try {
      const slug = new URL(place.bookingUrl).pathname.split("/").filter(Boolean).filter((part) => part !== "is" && part !== "en").at(-1);
      if (slug) return `book:${foldSlug(slug)}`;
    } catch {
      /* fall through to the name */
    }
  }
  const name = foldSlug(place.name).replace(/(restaurant|restauranten)$/g, "");
  return `name:${name}:${place.lat.toFixed(3)}:${place.lng.toFixed(3)}`;
}

function dedupePlaces(places: PlanPlace[]): PlanPlace[] {
  const seen = new Set<string>();
  const out: PlanPlace[] = [];
  for (const place of places) {
    const key = placeIdentity(place);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(place);
  }
  return out;
}

export function dinnerCandidates(event: PlanEventInput, start: Date, restaurants: Restaurant[] = restaurantSnapshot.places, lunch = false): PlanPlace[] {
  const venue = eventPoint(event);
  if (!venue) return [];
  const osm = osmHoursByName();
  const found: PlanPlace[] = [];
  for (const place of restaurants) {
    if (lunch ? !isLunchPlace(place) : !isDinnerRestaurant(place)) continue;
    if (place.bookingUrl && !bookingMatchesPlace(place.name, place.bookingUrl) && !lunch) continue;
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
      bookingUrl: place.bookingUrl ?? null,
    });
  }
  return dedupePlaces(rankPlaces(found));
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
    if (place.bookingUrl && !bookingMatchesPlace(place.name, place.bookingUrl)) continue;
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
      bookingUrl: place.bookingUrl ?? null,
    });
  }
  return dedupePlaces(rankPlaces(found));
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

function clockOn(day: string, minutes: number): Date {
  const wrapped = ((minutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const hh = String(Math.floor(wrapped / 60)).padStart(2, "0");
  const mm = String(wrapped % 60).padStart(2, "0");
  return parseClock(day, `${hh}:${mm}`);
}

function minutesOf(date: Date): number {
  return date.getUTCHours() * 60 + date.getUTCMinutes();
}

/** A long occurrence is that day's opening window. A short timed occurrence is a fixed start. */
export function openingWindow(occurrence: PlanOccurrence): { open: Date; close: Date } | null {
  if (!occurrence.endsAt || occurrence.endsAt.getTime() <= occurrence.startsAt.getTime()) return null;
  const sameDay = reykjavikDay(occurrence.endsAt) === reykjavikDay(occurrence.startsAt);
  const minutes = (occurrence.endsAt.getTime() - occurrence.startsAt.getTime()) / 60_000;
  if (!sameDay || minutes < OPENING_WINDOW_MINUTES) return null;
  return { open: occurrence.startsAt, close: occurrence.endsAt };
}

/** Suggested visit start inside that day's hours. Never outside them. */
export function suggestedStartInHours(day: string, open: Date, close: Date): Date {
  const openMin = minutesOf(open);
  let closeMin = minutesOf(close);
  if (close.toISOString().slice(0, 10) !== day || closeMin <= openMin) closeMin += 24 * 60;
  const evening = 19 * 60;
  if (closeMin > evening && evening >= openMin && evening + 60 <= closeMin) return clockOn(day, evening);
  let startMin = closeMin - VISIT_MINUTES;
  if (startMin < openMin) startMin = openMin;
  return clockOn(day, startMin);
}

/** Days a run covers, in Atlantic/Reykjavik. A span longer than one day covers each date in between. */
export function occurrenceDays(occurrence: PlanOccurrence): string[] {
  const start = reykjavikDay(occurrence.startsAt);
  if (!occurrence.endsAt || occurrence.endsAt.getTime() <= occurrence.startsAt.getTime()) return [start];
  const end = reykjavikDay(occurrence.endsAt);
  if (end <= start) return [start];
  const days: string[] = [];
  for (let cursor = parseDay(start); reykjavikDay(cursor) <= end; cursor = addDays(cursor, 1)) {
    days.push(reykjavikDay(cursor));
    if (days.length > 400) break;
  }
  return days;
}

function coversDay(occurrence: PlanOccurrence, day: string): boolean {
  return occurrenceDays(occurrence).includes(day);
}

/**
 * An untimed evening stays open until 04:00 the next morning in Reykjavik.
 * A timed showing has passed after its end, or three hours after the start when no end is listed.
 */
export function showingStillOpen(occurrence: PlanOccurrence, day: string, now: Date): boolean {
  if (!coversDay(occurrence, day)) return false;
  const window = openingWindow(occurrence);
  if (window && reykjavikDay(window.open) === day) return window.close.getTime() >= now.getTime();
  const untimed = occurrence.allDay || occurrenceDays(occurrence).length > 1 || (!occurrence.endsAt && reykjavikMinutesSafe(occurrence.startsAt) === 0);
  if (untimed) {
    const eveningEnds = new Date(parseDay(day).getTime() + 28 * 60 * 60 * 1000);
    return now.getTime() < eveningEnds.getTime();
  }
  if (reykjavikDay(occurrence.startsAt) !== day) return false;
  const end = occurrence.endsAt && reykjavikDay(occurrence.endsAt) === day ? occurrence.endsAt.getTime() : occurrence.startsAt.getTime() + PAST_AFTER_MS;
  return now.getTime() <= end;
}

function reykjavikMinutesSafe(d: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Atlantic/Reykjavik", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  return Number(parts.find((part) => part.type === "hour")?.value ?? "0") * 60 + Number(parts.find((part) => part.type === "minute")?.value ?? "0");
}

function occurrenceForDay(event: PlanEventInput, query: EveningQuery, now: Date): { occurrence: PlanOccurrence; day: string } | null {
  const live = event.occurrences.filter((o) => o.status !== "cancelled");
  if (query.syning) {
    const wanted = new Date(query.syning).getTime();
    const hit = live.find((o) => o.startsAt.getTime() === wanted);
    if (hit) return { occurrence: hit, day: query.dagur && coversDay(hit, query.dagur) ? query.dagur : reykjavikDay(hit.startsAt) };
  }
  if (query.dagur) {
    const hit = live.find((o) => coversDay(o, query.dagur!));
    if (hit) return { occurrence: hit, day: query.dagur };
  }
  const today = reykjavikDay(now);
  const todayHit = live.find((o) => showingStillOpen(o, today, now));
  if (todayHit) return { occurrence: todayHit, day: today };
  for (const occurrence of live) {
    const next = occurrenceDays(occurrence).find((day) => day > today && showingStillOpen(occurrence, day, now));
    if (next) return { occurrence, day: next };
  }
  return null;
}

function chooseFromOccurrence(occurrence: PlanOccurrence, query: EveningQuery, day: string): ChosenShowing {
  const window = openingWindow(occurrence);
  const windowOnDay = window && reykjavikDay(window.open) === day ? window : null;
  const noFixed = occurrence.allDay || Boolean(windowOnDay) || occurrenceDays(occurrence).length > 1;
  if (!noFixed) {
    return { occurrence, start: occurrence.startsAt, allDay: false, suggestedStart: false, timeUnconfirmed: false, hoursOpen: null, hoursClose: null };
  }
  if (query.byrjar) {
    return { occurrence, start: parseClock(day, query.byrjar), allDay: true, suggestedStart: false, timeUnconfirmed: false, hoursOpen: windowOnDay?.open ?? null, hoursClose: windowOnDay?.close ?? null };
  }
  if (windowOnDay) {
    return {
      occurrence,
      start: suggestedStartInHours(day, windowOnDay.open, windowOnDay.close),
      allDay: true,
      suggestedStart: true,
      timeUnconfirmed: false,
      hoursOpen: windowOnDay.open,
      hoursClose: windowOnDay.close,
    };
  }
  // Date carrier only. The clock is unconfirmed and the plan is not built around midnight.
  return { occurrence, start: parseClock(day, "12:00"), allDay: true, suggestedStart: false, timeUnconfirmed: true, hoursOpen: null, hoursClose: null };
}

export function chooseShowing(event: PlanEventInput, query: EveningQuery, now: Date): ChosenShowing | "past" | null {
  const hit = occurrenceForDay(event, query, now);
  if (!hit) return event.occurrences.length ? "past" : null;
  if (hit.occurrence.status === "cancelled") return "past";
  if ((query.dagur || query.syning) && !query.byrjar && !showingStillOpen(hit.occurrence, hit.day, now)) return "past";
  return chooseFromOccurrence(hit.occurrence, query, hit.day);
}

export function nextShowingAfter(event: PlanEventInput, now: Date): Date | null {
  const today = reykjavikDay(now);
  for (const occurrence of event.occurrences) {
    if (occurrence.status === "cancelled") continue;
    const day = occurrenceDays(occurrence).find((item) => item >= today && showingStillOpen(occurrence, item, now));
    if (day) return parseClock(day, occurrence.allDay ? "12:00" : occurrence.startsAt.toISOString().slice(11, 16));
  }
  return null;
}

/** Definite noun for plan copy. Sports are a match, music a concert, exhibitions and theatre a show. */
const NOUN: Record<Lang, Record<"match" | "concert" | "show" | "event", { noFixed: string; past: string; next: string }>> = {
  is: {
    match: { noFixed: "Leikurinn hefur engan fastan upphafstíma.", past: "Þessi leikur er liðinn eða felldur niður.", next: "Næsti leikur" },
    concert: { noFixed: "Tónleikarnir hafa engan fastan upphafstíma.", past: "Þessir tónleikar eru liðnir eða felldir niður.", next: "Næstu tónleikar" },
    show: { noFixed: "Sýningin hefur engan fastan upphafstíma.", past: "Þessi sýning er liðin eða felld niður.", next: "Næsta sýning" },
    event: { noFixed: "Viðburðurinn hefur engan fastan upphafstíma.", past: "Þessi viðburður er liðinn eða felldur niður.", next: "Næsti viðburður" },
  },
  en: {
    match: { noFixed: "The match has no fixed start time.", past: "This match is past or cancelled.", next: "Next match" },
    concert: { noFixed: "The concert has no fixed start time.", past: "This concert is past or cancelled.", next: "Next concert" },
    show: { noFixed: "The show has no fixed start time.", past: "This show is past or cancelled.", next: "Next show" },
    event: { noFixed: "The event has no fixed start time.", past: "This event is past or cancelled.", next: "Next event" },
  },
  de: {
    match: { noFixed: "Das Spiel hat keine feste Anfangszeit.", past: "Dieses Spiel ist vorbei oder abgesagt.", next: "Nächstes Spiel" },
    concert: { noFixed: "Das Konzert hat keine feste Anfangszeit.", past: "Dieses Konzert ist vorbei oder abgesagt.", next: "Nächstes Konzert" },
    show: { noFixed: "Die Vorstellung hat keine feste Anfangszeit.", past: "Diese Vorstellung ist vorbei oder abgesagt.", next: "Nächste Vorstellung" },
    event: { noFixed: "Die Veranstaltung hat keine feste Anfangszeit.", past: "Diese Veranstaltung ist vorbei oder abgesagt.", next: "Nächste Veranstaltung" },
  },
  fr: {
    match: { noFixed: "Le match n'a pas d'heure de début fixe.", past: "Ce match est passé ou annulé.", next: "Match suivant" },
    concert: { noFixed: "Le concert n'a pas d'heure de début fixe.", past: "Ce concert est passé ou annulé.", next: "Concert suivant" },
    show: { noFixed: "Le spectacle n'a pas d'heure de début fixe.", past: "Ce spectacle est passé ou annulé.", next: "Spectacle suivant" },
    event: { noFixed: "L'événement n'a pas d'heure de début fixe.", past: "Cet événement est passé ou annulé.", next: "Événement suivant" },
  },
  es: {
    match: { noFixed: "El partido no tiene una hora de inicio fija.", past: "Este partido ya pasó o fue cancelado.", next: "Siguiente partido" },
    concert: { noFixed: "El concierto no tiene una hora de inicio fija.", past: "Este concierto ya pasó o fue cancelado.", next: "Siguiente concierto" },
    show: { noFixed: "La función no tiene una hora de inicio fija.", past: "Esta función ya pasó o fue cancelada.", next: "Siguiente función" },
    event: { noFixed: "El evento no tiene una hora de inicio fija.", past: "Este evento ya pasó o fue cancelado.", next: "Siguiente evento" },
  },
  it: {
    match: { noFixed: "La partita non ha un orario di inizio fisso.", past: "Questa partita è passata o annullata.", next: "Prossima partita" },
    concert: { noFixed: "Il concerto non ha un orario di inizio fisso.", past: "Questo concerto è passato o annullato.", next: "Prossimo concerto" },
    show: { noFixed: "Lo spettacolo non ha un orario di inizio fisso.", past: "Questo spettacolo è passato o annullato.", next: "Prossimo spettacolo" },
    event: { noFixed: "L'evento non ha un orario di inizio fisso.", past: "Questo evento è passato o annullato.", next: "Prossimo evento" },
  },
  pl: {
    match: { noFixed: "Mecz nie ma stałej godziny rozpoczęcia.", past: "Ten mecz już się odbył albo został odwołany.", next: "Następny mecz" },
    concert: { noFixed: "Koncert nie ma stałej godziny rozpoczęcia.", past: "Ten koncert już się odbył albo został odwołany.", next: "Następny koncert" },
    show: { noFixed: "Spektakl nie ma stałej godziny rozpoczęcia.", past: "Ten spektakl już się odbył albo został odwołany.", next: "Następny spektakl" },
    event: { noFixed: "Wydarzenie nie ma stałej godziny rozpoczęcia.", past: "To wydarzenie już się odbyło albo zostało odwołane.", next: "Następne wydarzenie" },
  },
  zh: {
    match: { noFixed: "这场比赛没有固定开始时间。", past: "这场比赛已结束或已取消。", next: "下一场比赛" },
    concert: { noFixed: "这场音乐会没有固定开始时间。", past: "这场音乐会已结束或已取消。", next: "下一场音乐会" },
    show: { noFixed: "这场演出没有固定开始时间。", past: "这场演出已结束或已取消。", next: "下一场演出" },
    event: { noFixed: "这项活动没有固定开始时间。", past: "这项活动已结束或已取消。", next: "下一项活动" },
  },
  ja: {
    match: { noFixed: "この試合に決まった開始時刻はありません。", past: "この試合は終了したか中止です。", next: "次の試合" },
    concert: { noFixed: "このコンサートに決まった開始時刻はありません。", past: "このコンサートは終了したか中止です。", next: "次のコンサート" },
    show: { noFixed: "この公演に決まった開始時刻はありません。", past: "この公演は終了したか中止です。", next: "次の公演" },
    event: { noFixed: "このイベントに決まった開始時刻はありません。", past: "このイベントは終了したか中止です。", next: "次のイベント" },
  },
};

export function planNoun(categorySlug: string | null, lang: Lang): { noFixed: string; past: string; next: string } {
  const kind = categorySlug === "ithrottir" ? "match" : categorySlug === "tonlist" ? "concert" : categorySlug === "syningar" || categorySlug === "leikhus" ? "show" : "event";
  return NOUN[lang][kind];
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
  const windowEnd = showing.hoursClose && showing.hoursClose.getTime() > showing.start.getTime() ? showing.hoursClose : showing.occurrence.endsAt;
  const { end, estimated } = showing.timeUnconfirmed
    ? { end: showing.start, estimated: false }
    : eventEndAt(showing.start, windowEnd, event.runtimeMinutes);
  const lunch = !showing.timeUnconfirmed && showing.start.getUTCHours() < 17;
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
      beforeKind: lunch ? "lunch" : "dinner",
      afterEmpty: null,
    };
  }

  const dinnerPool = showing.timeUnconfirmed ? [] : dinnerCandidates(event, showing.start, restaurants, lunch);
  const afterPool = showing.timeUnconfirmed ? [] : afterCandidates(event, end, restaurants, osmPlaces);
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
    beforeKind: lunch ? "lunch" : "dinner",
    afterEmpty: afterPool.length ? null : "none-nearby",
  };
}

export function hoursLine(place: PlanPlace, lang: Lang, when: Date): string {
  const formatted = formatOpeningHours(place.openingHours, lang, when);
  if (formatted) return formatted;
  return say(lang, "Opnunartími ÓSTAÐFEST", "Opening hours UNCONFIRMED");
}

export function walkLine(minutes: number | null, lang: Lang): string | null {
  return walkLabel(minutes, lang);
}

export function swapHref(slug: string, query: EveningQuery, dinnerId: string | null, afterId: string | null): string {
  return eveningPath(slug, { ...query, matur: dinnerId, eftir: afterId });
}
