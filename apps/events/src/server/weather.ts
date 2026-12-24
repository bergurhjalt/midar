import "server-only";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  NOAA_KP_URL,
  classifyMood,
  decideAurora,
  daylightLine,
  eveningWindow,
  forecastCredit,
  hoursInWindow,
  moodLine,
  parseAuroraXml,
  parseForecastXml,
  parseNoaaKp,
  rankedDarkSpots,
  stationForPlace,
  warmUpPlaces,
  type AuroraDecision,
  type ForecastHour,
  type Mood,
  type WarmPlace,
} from "@/lib/weather";
import { fetchAuroraXml, fetchForecastXml, fetchWeatherText } from "@/lib/weather-fetch";
import type { Lang } from "@/lib/i18n";
import { reykjavikClock, reykjavikDay } from "@/lib/time";

export type WeatherSnapshot = {
  stationId: number | null;
  fetchedClock: string | null;
  hours: ForecastHour[];
  mood: Mood | null;
  moodText: string | null;
  credit: string | null;
  daylight: string | null;
  aurora: (AuroraDecision & { spots: ReturnType<typeof rankedDarkSpots>; warm: WarmPlace[]; fallbackHref: string }) | null;
};

const FIXTURE_DIR = join(dirname(fileURLToPath(import.meta.url)), "../data/weather-fixtures");

function fixtureName(raw: string | string[] | undefined): string | null {
  if (process.env.VERCEL) return process.env.MIDAR_WEATHER_FIXTURE ?? null;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value || process.env.MIDAR_WEATHER_FIXTURE || null;
}

function readFixture(name: string): string | null {
  try {
    return readFileSync(join(FIXTURE_DIR, name), "utf8");
  } catch {
    return null;
  }
}

function fixtureForecast(kind: string): string | null {
  if (kind === "fail") return null;
  const live = readFixture("forecast-reykjavik.xml");
  if (!live) return null;
  if (kind === "wet") {
    return live.replace(/<W>[^<]*<\/W><N>[^<]*<\/N><R>[^<]*<\/R>/g, "<W>Rigning</W><N>100</N><R>1,2</R>");
  }
  if (kind === "storm") {
    return live.replace(/<F>[^<]*<\/F>/g, "<F>16</F>");
  }
  if (kind === "clear" || kind === "aurora") {
    return live.replace(/<F>[^<]*<\/F>/g, "<F>3</F>").replace(/<W>[^<]*<\/W><N>[^<]*<\/N><R>[^<]*<\/R>/g, "<W>Heiðskírt</W><N>10</N><R>0,0</R>");
  }
  return live;
}

function fixtureAurora(kind: string): string | null {
  const live = readFixture("aurora.xml");
  if (!live) return null;
  if (kind === "aurora") return live.replace(/<activity_forecast>[^<]*<\/activity_forecast>/g, "<activity_forecast>5</activity_forecast>");
  return live;
}

function parseJsonKp(text: string) {
  try {
    return parseNoaaKp(JSON.parse(text) as unknown);
  } catch {
    return null;
  }
}

export async function loadWeatherSnapshot(opts: {
  lang: Lang;
  area: string | null | undefined;
  region?: string | null;
  now: Date;
  fixture?: string | string[] | undefined;
  events?: Array<{ slug: string; title: string; categorySlug: string | null; venueName: string | null; lat: number | null; lng: number | null; venueCity?: string | null }>;
}): Promise<WeatherSnapshot> {
  const day = reykjavikDay(opts.now);
  const daylight = daylightLine(day, opts.area, opts.lang, opts.region);
  const stationId = stationForPlace(opts.area, opts.region);
  const empty: WeatherSnapshot = { stationId, fetchedClock: null, hours: [], mood: null, moodText: null, credit: null, daylight, aurora: null };
  if (stationId == null) return empty;

  const fixture = fixtureName(opts.fixture);
  let forecastXml: string | null;
  let auroraXml: string | null;
  let noaaJson: string | null;
  if (fixture === "fail") {
    forecastXml = null;
    auroraXml = null;
    noaaJson = null;
  } else if (fixture) {
    forecastXml = fixtureForecast(fixture);
    auroraXml = fixtureAurora(fixture);
    noaaJson = readFixture("noaa-kp.json");
  } else {
    // One cached forecast per station. Mood reads both Icelandic and English weather words.
    [forecastXml, auroraXml] = await Promise.all([fetchForecastXml(stationId, "is"), fetchAuroraXml("is")]);
    noaaJson = null;
  }

  const forecast = forecastXml ? parseForecastXml(forecastXml) : null;
  if (!forecast) return empty;

  const window = eveningWindow(opts.now, day);
  const eveningHours = hoursInWindow(forecast.hours, day, window.fromMin, window.toMin);
  const mood = classifyMood(eveningHours);
  const fetchedClock = reykjavikClock(opts.now);
  const nights = auroraXml ? parseAuroraXml(auroraXml) : [];
  const night = nights.find((row) => row.eveningDate === day) ?? null;
  let noaa = noaaJson ? parseJsonKp(noaaJson) : null;
  if ((!night || night.activity == null) && !fixture) {
    const text = await fetchWeatherText(NOAA_KP_URL);
    noaa = text ? parseJsonKp(text) : null;
  }
  const decision = decideAurora({ night, hours: forecast.hours, noaa, eveningDate: day });
  const aurora = decision.show
    ? {
        ...decision,
        spots: rankedDarkSpots(opts.area, opts.lang, opts.region),
        warm: warmUpPlaces(opts.area, opts.now, opts.lang, opts.events ?? []),
        fallbackHref: "/matur-og-drykkur",
      }
    : null;

  return {
    stationId,
    fetchedClock,
    hours: forecast.hours,
    mood,
    moodText: moodLine(mood, opts.lang),
    credit: forecastCredit(fetchedClock, opts.lang),
    daylight,
    aurora,
  };
}
