import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { clockMinutes, daylightAt } from "./daylight";
import {
  classifyMood,
  decideAurora,
  parseAuroraXml,
  parseForecastXml,
  parseNoaaKp,
  settingOf,
  stationForPlace,
  type ForecastHour,
} from "./weather";

const dir = join(dirname(fileURLToPath(import.meta.url)), "../data/weather-fixtures");
const forecastXml = readFileSync(join(dir, "forecast-reykjavik.xml"), "utf8");
const auroraXml = readFileSync(join(dir, "aurora.xml"), "utf8");
const noaaJson = JSON.parse(readFileSync(join(dir, "noaa-kp.json"), "utf8")) as unknown;

function hour(partial: Partial<ForecastHour> & { ftime: string }): ForecastHour {
  return { windMs: 3, windDir: "A", tempC: 1, weather: "Skýjað", cloudPct: 80, precipMm: 0, ...partial };
}

describe("forecast XML", () => {
  it("parses Reykjavík hours with cloud cover and precipitation", () => {
    const parsed = parseForecastXml(forecastXml);
    assert.ok(parsed);
    assert.equal(parsed.stationId, 1);
    assert.equal(parsed.name, "Reykjavík");
    assert.ok(parsed.hours.length > 10);
    const first = parsed.hours[0]!;
    assert.equal(first.ftime, "2026-12-24 01:00:00");
    assert.equal(first.cloudPct, 100);
    assert.equal(first.precipMm, 0);
    const rain = parsed.hours.find((row) => row.ftime === "2026-12-24 08:00:00");
    assert.equal(rain?.precipMm, 1.5);
    assert.equal(rain?.weather, "Rigning");
  });

  it("returns null when the station has no forecast", () => {
    assert.equal(parseForecastXml("<forecasts></forecasts>"), null);
    assert.equal(parseForecastXml('<forecasts><station id="422" valid="0"><name>X</name></station></forecasts>'), null);
  });
});

describe("aurora XML", () => {
  it("parses activity, darkness and sun times from the saved feed", () => {
    const nights = parseAuroraXml(auroraXml);
    const night = nights.find((row) => row.eveningDate === "2026-12-24");
    assert.ok(night);
    assert.equal(night.activity, 3);
    assert.equal(night.sunset, "15:33");
    assert.equal(night.sunrise, "11:22");
    assert.equal(night.darkness, "16:50");
  });
});

describe("weather mood", () => {
  it("marks rain, storm, clear and otherwise neutral", () => {
    assert.equal(classifyMood([hour({ ftime: "2026-12-24 18:00:00", precipMm: 0.5, weather: "Skýjað" })]), "wet");
    assert.equal(classifyMood([hour({ ftime: "2026-12-24 18:00:00", weather: "Slydda", precipMm: 0 })]), "wet");
    assert.equal(classifyMood([hour({ ftime: "2026-12-24 18:00:00", windMs: 15, weather: "Skýjað" })]), "storm");
    assert.equal(
      classifyMood([
        hour({ ftime: "2026-12-24 18:00:00", cloudPct: 20, windMs: 4, weather: "Léttskýjað" }),
        hour({ ftime: "2026-12-24 19:00:00", cloudPct: 10, windMs: 3, weather: "Heiðskírt" }),
      ]),
      "clear",
    );
    assert.equal(classifyMood([hour({ ftime: "2026-12-24 18:00:00", cloudPct: 80, windMs: 4 })]), "neutral");
  });
});

describe("aurora rule", () => {
  const clearHours: ForecastHour[] = [
    hour({ ftime: "2026-12-24 17:00:00", cloudPct: 20, precipMm: 0, weather: "Léttskýjað" }),
    hour({ ftime: "2026-12-24 18:00:00", cloudPct: 40, precipMm: 0, weather: "Léttskýjað" }),
    hour({ ftime: "2026-12-24 22:00:00", cloudPct: 30, precipMm: 0, weather: "Léttskýjað" }),
    hour({ ftime: "2026-12-25 00:00:00", cloudPct: 20, precipMm: 0, weather: "Léttskýjað" }),
  ];
  const night = parseAuroraXml(auroraXml).find((row) => row.eveningDate === "2026-12-24")!;

  it("hides activity 3, shows 4 with cloud 40, hides cloud 50, wet hours and empty activity", () => {
    assert.equal(decideAurora({ night: { ...night, activity: 3 }, hours: clearHours, noaa: null, eveningDate: "2026-12-24" }).show, false);
    assert.equal(decideAurora({ night: { ...night, activity: 4 }, hours: clearHours, noaa: null, eveningDate: "2026-12-24" }).show, true);
    const cloudy = clearHours.map((row) => ({ ...row, cloudPct: 50 }));
    assert.equal(decideAurora({ night: { ...night, activity: 4 }, hours: cloudy, noaa: null, eveningDate: "2026-12-24" }).show, false);
    const wet = clearHours.map((row, i) => (i === 1 ? { ...row, precipMm: 0.6, weather: "Rigning" } : row));
    assert.equal(decideAurora({ night: { ...night, activity: 4 }, hours: wet, noaa: null, eveningDate: "2026-12-24" }).show, false);
    assert.equal(decideAurora({ night: { ...night, activity: null }, hours: clearHours, noaa: null, eveningDate: "2026-12-24" }).show, false);
  });

  it("uses the NOAA label path when activity is empty and Kp is high", () => {
    const samples = parseNoaaKp([
      { time_tag: "2026-12-24T18:00:00", kp: 4.3, observed: "predicted" },
      { time_tag: "2026-12-24T21:00:00", kp: 5, observed: "predicted" },
    ]);
    const decision = decideAurora({ night: { ...night, activity: null }, hours: clearHours, noaa: samples, eveningDate: "2026-12-24" });
    assert.equal(decision.show, true);
    assert.equal(decision.source, "noaa");
  });
});

describe("daylight", () => {
  it("matches the 24.12.2026 aurora feed within 3 minutes", () => {
    const times = daylightAt("2026-12-24", 64.1466, -21.9426);
    assert.ok(times);
    const rise = clockMinutes(times.sunrise);
    const set = clockMinutes(times.sunset);
    assert.ok(rise != null && set != null);
    assert.ok(Math.abs(rise - (11 * 60 + 22)) <= 3, `sunrise ${times.sunrise}`);
    assert.ok(Math.abs(set - (15 * 60 + 33)) <= 3, `sunset ${times.sunset}`);
  });
});

describe("setting and stations", () => {
  it("returns unknown when indoor or outdoor is not known", () => {
    assert.equal(settingOf({ categorySlug: "ithrottir", title: "Valur og KR" }), "unknown");
    assert.equal(settingOf({ categorySlug: "kvikmyndir", title: "Dune" }), "indoor");
    assert.equal(settingOf({ categorySlug: "hatidir", title: "Útihátíð í Laugardal" }), "outdoor");
  });

  it("shows nothing for a town without a verified station", () => {
    assert.equal(stationForPlace("Reykjavík"), 1);
    assert.equal(stationForPlace("Kópavogur"), 1);
    assert.equal(stationForPlace("Akureyri"), 3471);
    assert.equal(stationForPlace("Ísafjörður"), null);
    assert.equal(stationForPlace("Vestmannaeyjar"), null);
    assert.equal(stationForPlace(null, "vestfirdir"), null);
  });
});

describe("NOAA fixture", () => {
  it("reads Kp samples", () => {
    const samples = parseNoaaKp(noaaJson);
    assert.ok(samples.length > 3);
  });
});
