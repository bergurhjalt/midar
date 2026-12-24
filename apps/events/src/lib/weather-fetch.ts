import { WEATHER_UA, auroraUrl, forecastUrl, parseForecastXml } from "./weather";
import type { Lang } from "./i18n";

export async function fetchWeatherText(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: { "user-agent": WEATHER_UA, accept: "application/xml,text/xml,application/json;q=0.9,*/*;q=0.8" },
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 3600 },
    });
    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  }
}

export async function fetchForecastXml(stationId: number, lang: Lang): Promise<string | null> {
  return fetchWeatherText(forecastUrl(stationId, lang));
}

export async function fetchAuroraXml(lang: Lang): Promise<string | null> {
  return fetchWeatherText(auroraUrl(lang));
}

export function forecastOrNull(xml: string | null) {
  return xml ? parseForecastXml(xml) : null;
}
