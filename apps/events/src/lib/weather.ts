import { barsCafesSnapshot } from "./bars-cafes";
import { daylightAt, isWinterDaylightSeason } from "./daylight";
import type { Lang } from "./i18n";
import { say } from "./say";
import { parseOpeningHours } from "./opening-hours";
import { placeName } from "./place-name";
import { metresBetween, usablePoint, walkLabel, walkMinutes } from "./walk";

export const WEATHER_UA = "midar/1.0 (+https://midar-taupe.vercel.app)";
export const FORECAST_URL = "https://xmlweather.vedur.is/?op_w=xml&type=forec&view=xml&params=F;D;T;W;N;R";
export const AURORA_URL = "https://xmlweather.vedur.is/aurora?op=xml&type=index";
export const NOAA_KP_URL = "https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json";
export const VEDUR_FORECAST_PAGE = "https://vedur.is";
export const VEDUR_AURORA_PAGE = "https://en.vedur.is/weather/articles/nr/2588";
export const VISIT_AURORA_PAGE = "https://visitreykjavik.is/top-spots-northern-lights-reykjavik";

export type Mood = "wet" | "storm" | "clear" | "neutral";
export type Setting = "indoor" | "outdoor" | "unknown";
export type AuroraSource = "vedur" | "noaa";

export type ForecastHour = {
  ftime: string;
  windMs: number | null;
  windDir: string | null;
  tempC: number | null;
  weather: string;
  cloudPct: number | null;
  precipMm: number | null;
};

export type StationForecast = {
  stationId: number;
  name: string;
  hours: ForecastHour[];
};

export type AuroraNight = {
  eveningDate: string;
  activity: number | null;
  sunset: string | null;
  darkness: string | null;
  dawn: string | null;
  sunrise: string | null;
  moonAge: number | null;
  moonScheduleType: number | null;
  moonSchedule: string | null;
  moonrise: string | null;
  moonset: string | null;
};

export type KpSample = { time: string; kp: number; kind: string };

export type DarkSpot = {
  name: string;
  area: string;
  lat: number;
  lng: number;
  osm: string;
  source: string;
};

export const DARK_SPOTS: DarkSpot[] = [
  { name: "Grótta", area: "Seltjarnarnes", lat: 64.16425, lng: -22.02194, osm: "relation 8835151", source: VISIT_AURORA_PAGE },
  { name: "Búrfellsgjá", area: "Garðabær", lat: 64.0326, lng: -21.83538, osm: "way 137830897", source: VISIT_AURORA_PAGE },
  { name: "Rauðhólar", area: "Heiðmörk, Reykjavík", lat: 64.09421, lng: -21.75522, osm: "relation 8600434", source: VISIT_AURORA_PAGE },
  { name: "Úlfarsfell", area: "Reykjavík / Mosfellsbær", lat: 64.14699, lng: -21.71025, osm: "node 4363605000", source: VISIT_AURORA_PAGE },
  { name: "Straumsvík", area: "Hafnarfjörður", lat: 64.04346, lng: -22.04427, osm: "relation 9679979", source: VISIT_AURORA_PAGE },
  { name: "Elliðaárdalur", area: "Reykjavík", lat: 64.11064, lng: -21.80075, osm: "relation 3991023", source: VISIT_AURORA_PAGE },
  { name: "Kleifarvatn", area: "Krýsuvík", lat: 63.92664, lng: -21.96992, osm: "relation 12379760", source: VISIT_AURORA_PAGE },
];

/** Town centres used only for daylight and distance, never as a guessed forecast point. */
export const TOWN_CENTRES: Record<string, { lat: number; lng: number }> = {
  Reykjavík: { lat: 64.1466, lng: -21.9426 },
  Kópavogur: { lat: 64.112, lng: -21.913 },
  Hafnarfjörður: { lat: 64.067, lng: -21.95 },
  Garðabær: { lat: 64.088, lng: -21.923 },
  Mosfellsbær: { lat: 64.166, lng: -21.69 },
  Seltjarnarnes: { lat: 64.153, lng: -22.0 },
  Akureyri: { lat: 65.683, lng: -18.09 },
  Egilsstaðir: { lat: 65.263, lng: -14.395 },
  Höfn: { lat: 64.254, lng: -15.212 },
  "Höfn í Hornafirði": { lat: 64.254, lng: -15.212 },
  Keflavík: { lat: 64.004, lng: -22.563 },
  Reykjanesbær: { lat: 64.004, lng: -22.563 },
  Stykkishólmur: { lat: 65.075, lng: -22.73 },
  Selfoss: { lat: 63.933, lng: -20.997 },
  Ísafjörður: { lat: 66.075, lng: -23.124 },
  Borgarnes: { lat: 64.538, lng: -21.921 },
  Vestmannaeyjar: { lat: 63.442, lng: -20.273 },
};

const CAPITAL = new Set(["Reykjavík", "Kópavogur", "Hafnarfjörður", "Garðabær", "Mosfellsbær", "Seltjarnarnes"]);

/** Verified forecast station ids from xmlweather.vedur.is on 24.12.2026. */
const TOWN_STATION: Record<string, number> = {
  Reykjavík: 1,
  Kópavogur: 1,
  Hafnarfjörður: 1,
  Garðabær: 1,
  Mosfellsbær: 1,
  Seltjarnarnes: 1,
  Akureyri: 3471,
  Egilsstaðir: 571,
  Höfn: 5544,
  "Höfn í Hornafirði": 5544,
  Keflavík: 990,
  Reykjanesbær: 990,
  Stykkishólmur: 178,
  Selfoss: 6300,
};

const REGION_STATION: Record<string, number | null> = {
  hofudborgarsvaedid: 1,
  reykjanes: 990,
  vesturland: 178,
  vestfirdir: null,
  nordurland: 3471,
  austurland: 571,
  sudurland: 6300,
};

/** Reference town for daylight when the visitor picked a region, not a town. */
const REGION_REFERENCE: Record<string, string> = {
  hofudborgarsvaedid: "Reykjavík",
  reykjanes: "Reykjanesbær",
  vesturland: "Borgarnes",
  vestfirdir: "Ísafjörður",
  nordurland: "Akureyri",
  austurland: "Egilsstaðir",
  sudurland: "Selfoss",
};

const WET_WORDS = [
  "rigning",
  "slydda",
  "snjókoma",
  "súld",
  "skúrir",
  "él",
  "rain",
  "sleet",
  "snow",
  "drizzle",
  "shower",
  "showers",
];

const INDOOR_CATEGORIES = new Set(["kvikmyndir", "leikhus", "syningar", "tonlist", "uppistand", "namskeid", "truarlegt"]);
const OUTDOOR_MARK = /útihátíð|útivist|útiti|outdoor|open[- ]air/i;

export function stationForPlace(area: string | null | undefined, region?: string | null): number | null {
  const town = placeName(area) ?? area?.trim() ?? "";
  if (town) return TOWN_STATION[town] ?? null;
  if (region && region in REGION_STATION) return REGION_STATION[region] ?? null;
  return 1;
}

/** Town whose coordinates the daylight line uses. A chosen town wins; otherwise the region's reference town. */
export function referenceTown(area: string | null | undefined, region?: string | null): string {
  const town = placeName(area);
  if (town && TOWN_CENTRES[town]) return town;
  if (region && REGION_REFERENCE[region]) return REGION_REFERENCE[region]!;
  return "Reykjavík";
}

export function centreForPlace(area: string | null | undefined, region?: string | null): { lat: number; lng: number } {
  return TOWN_CENTRES[referenceTown(area, region)] ?? TOWN_CENTRES.Reykjavík!;
}

function tag(block: string, name: string): string {
  const match = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(block);
  return match?.[1]?.trim() ?? "";
}

function num(raw: string): number | null {
  if (!raw) return null;
  const n = Number(raw.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export function parseForecastXml(xml: string): StationForecast | null {
  if (!xml.includes("<forecast")) return null;
  const station = /<station\s+id="(\d+)"\s+valid="(\d+)"/.exec(xml);
  if (!station || station[2] !== "1") return null;
  const hours: ForecastHour[] = [];
  for (const block of xml.matchAll(/<forecast>([\s\S]*?)<\/forecast>/g)) {
    const body = block[1] ?? "";
    const ftime = tag(body, "ftime");
    if (!ftime) continue;
    hours.push({
      ftime,
      windMs: num(tag(body, "F")),
      windDir: tag(body, "D") || null,
      tempC: num(tag(body, "T")),
      weather: tag(body, "W"),
      cloudPct: num(tag(body, "N")),
      precipMm: num(tag(body, "R")),
    });
  }
  if (!hours.length) return null;
  return { stationId: Number(station[1]), name: tag(xml, "name"), hours };
}

export function parseAuroraXml(xml: string): AuroraNight[] {
  const nights: AuroraNight[] = [];
  for (const block of xml.matchAll(/<night_data>([\s\S]*?)<\/night_data>/g)) {
    const body = block[1] ?? "";
    const activityRaw = tag(body, "activity_forecast");
    const activity = activityRaw === "" ? null : num(activityRaw);
    nights.push({
      eveningDate: tag(body, "evening_date"),
      activity: activity == null ? null : Math.round(activity),
      sunset: tag(body, "sunset") || null,
      darkness: tag(body, "darkness") || null,
      dawn: tag(body, "dawn") || null,
      sunrise: tag(body, "sunrise") || null,
      moonAge: num(tag(body, "age")),
      moonScheduleType: num(tag(body, "schedule_type")),
      moonSchedule: tag(body, "schedule_description") || null,
      moonrise: tag(body, "moonrise") || null,
      moonset: tag(body, "moonset") || null,
    });
  }
  return nights;
}

export function parseNoaaKp(json: unknown): KpSample[] {
  if (!Array.isArray(json)) return [];
  const out: KpSample[] = [];
  for (const row of json) {
    if (!row || typeof row !== "object") continue;
    const rec = row as { time_tag?: unknown; kp?: unknown; observed?: unknown };
    if (typeof rec.time_tag !== "string" || typeof rec.kp !== "number") continue;
    out.push({ time: rec.time_tag, kp: rec.kp, kind: typeof rec.observed === "string" ? rec.observed : "" });
  }
  return out;
}

function hourStamp(ftime: string): Date {
  return new Date(ftime.replace(" ", "T") + "Z");
}

function dayOf(ftime: string): string {
  return ftime.slice(0, 10);
}

function minutesOf(ftime: string): number {
  return Number(ftime.slice(11, 13)) * 60 + Number(ftime.slice(14, 16));
}

export function eveningWindow(now: Date, day: string): { fromMin: number; toMin: number } {
  const today = now.toISOString().slice(0, 10);
  const nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
  if (day !== today) return { fromMin: 16 * 60, toMin: 24 * 60 };
  if (nowMin < 16 * 60) return { fromMin: 16 * 60, toMin: 24 * 60 };
  return { fromMin: nowMin, toMin: 24 * 60 };
}

export function hoursInWindow(hours: ForecastHour[], day: string, fromMin: number, toMin: number): ForecastHour[] {
  return hours.filter((hour) => dayOf(hour.ftime) === day && minutesOf(hour.ftime) >= fromMin && minutesOf(hour.ftime) < toMin);
}

function isWetHour(hour: ForecastHour): boolean {
  if (hour.precipMm != null && hour.precipMm >= 0.5) return true;
  const text = hour.weather.toLocaleLowerCase("is");
  return WET_WORDS.some((word) => text.includes(word));
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export function classifyMood(hours: ForecastHour[]): Mood {
  if (!hours.length) return "neutral";
  if (hours.some((hour) => (hour.windMs ?? 0) >= 15)) return "storm";
  if (hours.some(isWetHour)) return "wet";
  const clouds = hours.map((hour) => hour.cloudPct).filter((n): n is number => n != null);
  const winds = hours.map((hour) => hour.windMs).filter((n): n is number => n != null);
  const cloud = median(clouds);
  const maxWind = winds.length ? Math.max(...winds) : 0;
  if (cloud != null && cloud <= 30 && maxWind < 10) return "clear";
  return "neutral";
}

export function settingOf(listing: { categorySlug?: string | null; title?: string | null; venueName?: string | null; kind?: string | null }): Setting {
  const text = `${listing.title ?? ""} ${listing.venueName ?? ""}`;
  if (OUTDOOR_MARK.test(text)) return "outdoor";
  if (listing.categorySlug && INDOOR_CATEGORIES.has(listing.categorySlug)) return "indoor";
  if (listing.kind === "film") return "indoor";
  return "unknown";
}

export function orderByMood<T>(items: T[], mood: Mood | null, setting: (item: T) => Setting): T[] {
  if (!mood || mood === "neutral") return items;
  const rank = (item: T) => {
    const value = setting(item);
    if (mood === "wet" || mood === "storm") return value === "indoor" ? 0 : value === "unknown" ? 1 : 2;
    return value === "outdoor" ? 0 : value === "unknown" ? 1 : 2;
  };
  return items
    .map((item, index) => ({ item, index, rank: rank(item) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((row) => row.item);
}

export function moodLine(mood: Mood | null, lang: Lang): string | null {
  if (mood === "wet") return say(lang, "Rigning í kvöld: inni fyrst", "Rain tonight: indoor picks first");
  if (mood === "storm") return say(lang, "Hvasst í kvöld: inni fyrst", "Windy tonight: indoor picks first");
  if (mood === "clear") return say(lang, "Bjart og lygnt: gott að vera úti", "Clear and calm: good to be outside");
  return null;
}

export function forecastCredit(fetchedClock: string, lang: Lang): string {
  return lang === "is"
    ? `Veðurspá: Veðurstofa Íslands, sótt ${fetchedClock}`
    : say(lang, `Veðurspá: Veðurstofa Íslands, sótt ${fetchedClock}`, `Forecast: Icelandic Met Office, fetched ${fetchedClock}`);
}

export function daylightLine(day: string, area: string | null | undefined, lang: Lang, region?: string | null): string | null {
  if (!isWinterDaylightSeason(day)) return null;
  const town = referenceTown(area, region);
  const centre = centreForPlace(area, region);
  const times = daylightAt(day, centre.lat, centre.lng);
  if (!times) return null;
  return lang === "is"
    ? `Birta í dag (${town}) ${times.sunrise} til ${times.sunset}`
    : say(lang, `Birta í dag (${town}) ${times.sunrise} til ${times.sunset}`, `Daylight today (${town}) ${times.sunrise} to ${times.sunset}`);
}

function clockToMin(clock: string | null): number | null {
  if (!clock) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(clock);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function noaaMaxKp(samples: KpSample[], eveningDate: string): number | null {
  const start = Date.parse(`${eveningDate}T18:00:00Z`);
  const end = Date.parse(`${eveningDate}T03:00:00Z`) + 24 * 60 * 60 * 1000;
  const values = samples
    .filter((sample) => sample.kind === "predicted" || sample.kind === "estimated" || sample.kind === "")
    .map((sample) => ({ t: Date.parse(sample.time.endsWith("Z") ? sample.time : `${sample.time}Z`), kp: sample.kp }))
    .filter((sample) => Number.isFinite(sample.t) && sample.t >= start && sample.t < end)
    .map((sample) => sample.kp);
  return values.length ? Math.max(...values) : null;
}

export type AuroraDecision = {
  show: boolean;
  activity: number | null;
  source: AuroraSource | null;
  cloudPct: number | null;
  darkness: string | null;
  brightMoon: boolean;
};

export function decideAurora(input: {
  night: AuroraNight | null;
  hours: ForecastHour[];
  noaa: KpSample[] | null;
  eveningDate: string;
}): AuroraDecision {
  const empty: AuroraDecision = { show: false, activity: null, source: null, cloudPct: null, darkness: input.night?.darkness ?? null, brightMoon: false };
  const darkness = input.night?.darkness ?? "16:50";
  const darkMin = clockToMin(darkness);
  if (darkMin == null) return empty;
  const window = hoursInWindow(input.hours, input.eveningDate, darkMin, 24 * 60).concat(
    hoursInWindow(input.hours, nextDay(input.eveningDate), 0, 60),
  );
  if (!window.length) return empty;
  if (window.some(isWetHour)) return empty;
  const clouds = window.map((hour) => hour.cloudPct).filter((n): n is number => n != null);
  const cloud = median(clouds);
  if (cloud == null || cloud > 40) return { ...empty, cloudPct: cloud, darkness };

  let activity: number | null = input.night?.activity ?? null;
  let source: AuroraSource | null = activity == null ? null : "vedur";
  if (activity == null && input.noaa) {
    const kp = noaaMaxKp(input.noaa, input.eveningDate);
    if (kp != null) {
      activity = kp;
      source = "noaa";
    }
  }
  if (activity == null || activity < 4) return { ...empty, activity, source, cloudPct: cloud, darkness };

  const moonAge = input.night?.moonAge ?? null;
  const brightMoon = moonAge != null && moonAge >= 12 && moonAge <= 18 && input.night?.moonScheduleType === 1;
  return { show: true, activity, source, cloudPct: Math.round(cloud), darkness, brightMoon };
}

function nextDay(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

export function rankedDarkSpots(area: string | null | undefined, lang: Lang, region?: string | null): Array<DarkSpot & { km: string; travel: string | null }> {
  const centre = centreForPlace(area, region);
  return [...DARK_SPOTS]
    .map((spot) => {
      const metres = metresBetween(centre.lat, centre.lng, spot.lat, spot.lng) * 1.3;
      const km = metres / 1000;
      const walk = walkMinutes(centre.lat, centre.lng, spot.lat, spot.lng);
      const travel = walk > 25 ? walkLabel(walk, lang) : null;
      const kmText = lang === "en" ? `${km.toFixed(1)} km` : `${km.toFixed(1).replace(".", ",")} km`;
      return { ...spot, km: kmText, travel, distance: metres };
    })
    .sort((a, b) => a.distance - b.distance)
    .map(({ distance: _distance, ...spot }) => spot);
}

function openAfter22(hours: string | null | undefined, day: Date): boolean {
  if (!hours) return false;
  const days = parseOpeningHours(hours, day);
  if (!days) return false;
  const weekday = (day.getUTCDay() + 6) % 7;
  const row = days[weekday]!;
  if (row.closed) return false;
  return row.spans.some((span) => span.close != null && span.open <= 22 * 60 && span.close > 22 * 60);
}

export type WarmPlace = { id: string; name: string; href: string | null; km: string };

export function warmUpPlaces(area: string | null | undefined, now: Date, lang: Lang, events: Array<{ slug: string; title: string; categorySlug: string | null; venueName: string | null; lat: number | null; lng: number | null; venueCity?: string | null }>): WarmPlace[] {
  const centre = centreForPlace(area);
  const town = placeName(area) ?? "Reykjavík";
  const found: Array<WarmPlace & { distance: number }> = [];
  for (const place of barsCafesSnapshot.places) {
    if (!openAfter22(place.openingHours, now)) continue;
    if (place.city && placeName(place.city) !== town && !CAPITAL.has(town)) continue;
    if (CAPITAL.has(town) && place.city && !CAPITAL.has(placeName(place.city) ?? "")) continue;
    if (!usablePoint(place.lat, place.lon) || place.lon == null) continue;
    const distance = metresBetween(centre.lat, centre.lng, place.lat, place.lon) * 1.3;
    const km = distance / 1000;
    found.push({
      id: place.id,
      name: place.name,
      href: place.website,
      km: lang === "en" ? `${km.toFixed(1)} km` : `${km.toFixed(1).replace(".", ",")} km`,
      distance,
    });
  }
  for (const event of events) {
    if (settingOf(event) !== "indoor") continue;
    if (event.venueCity && placeName(event.venueCity) !== town && !(CAPITAL.has(town) && CAPITAL.has(placeName(event.venueCity) ?? ""))) continue;
    if (!usablePoint(event.lat, event.lng) || event.lng == null) continue;
    const distance = metresBetween(centre.lat, centre.lng, event.lat, event.lng) * 1.3;
    const km = distance / 1000;
    found.push({
      id: event.slug,
      name: event.title,
      href: `/vidburdir/${event.slug}`,
      km: lang === "en" ? `${km.toFixed(1)} km` : `${km.toFixed(1).replace(".", ",")} km`,
      distance,
    });
  }
  const seen = new Set<string>();
  return found
    .sort((a, b) => a.distance - b.distance)
    .filter((place) => {
      const key = place.name.toLocaleLowerCase("is");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 3)
    .map(({ distance: _distance, ...place }) => place);
}

export function forecastUrl(stationId: number, lang: Lang): string {
  return `${FORECAST_URL}&lang=${lang === "en" ? "en" : "is"}&ids=${stationId}`;
}

export function auroraUrl(lang: Lang): string {
  return lang === "en" ? `${AURORA_URL}&lang=en` : AURORA_URL;
}

export { hourStamp };
