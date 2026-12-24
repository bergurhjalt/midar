import { Link } from "@/components/lang";
import { UsageBeacon, UsageLink } from "@/components/usage-beacon";
import type { Lang } from "@/lib/i18n";
import { say } from "@/lib/say";
import { VEDUR_AURORA_PAGE, VEDUR_FORECAST_PAGE } from "@/lib/weather";
import type { WeatherSnapshot } from "@/server/weather";

export function WeatherBlock({ weather, lang }: { weather: WeatherSnapshot; lang: Lang }) {
  const showMood = Boolean(weather.moodText);
  const showCredit = Boolean(weather.credit);
  const showDaylight = Boolean(weather.daylight);
  const showAurora = Boolean(weather.aurora);
  if (!showMood && !showCredit && !showDaylight && !showAurora) return null;
  return (
    <div className="mt-3 flex flex-col gap-3" data-weather>
      {showDaylight ? <p className="font-serif text-sm italic text-ink">{weather.daylight}</p> : null}
      {showMood ? (
        <p className="text-base font-semibold text-ink" data-weather-mood>
          {weather.moodText}
        </p>
      ) : null}
      {showCredit ? (
        <p className="text-sm text-ink-2">
          <UsageBeacon kind="weather_line_view" subject="vedur" />
          <a href={VEDUR_FORECAST_PAGE} className="inline-flex min-h-12 items-center underline underline-offset-4" rel="noreferrer">
            {weather.credit}
          </a>
        </p>
      ) : null}
      {weather.aurora ? <AuroraBanner weather={weather} lang={lang} /> : null}
    </div>
  );
}

function AuroraBanner({ weather, lang }: { weather: WeatherSnapshot; lang: Lang }) {
  const aurora = weather.aurora!;
  const activity = aurora.activity == null ? null : Math.round(aurora.activity);
  return (
    <section className="rounded-[16px] border border-line bg-paper-2 px-4 py-4" aria-labelledby="nordurljos" data-aurora>
      <UsageBeacon kind="aurora_banner_view" subject="banner" />
      <h2 id="nordurljos" className="display break-words text-2xl leading-tight">
        {say(lang, "Norðurljós í kvöld", "Northern lights tonight")}
      </h2>
      <ul className="mt-2 flex flex-col gap-1 text-sm text-ink">
        {activity != null ? <li>{say(lang, "Virkni {n} af 9", "Activity {n} of 9", { n: activity })}</li> : null}
        {aurora.cloudPct != null ? <li>{say(lang, "Skýjahula um {n}%", "Cloud cover about {n}%", { n: aurora.cloudPct })}</li> : null}
        {aurora.darkness ? <li>{say(lang, "Dimmt eftir {time}", "Dark after {time}", { time: aurora.darkness })}</li> : null}
        {aurora.source === "noaa" ? <li>{say(lang, "Byggt á Kp-spá NOAA", "Based on the NOAA Kp forecast")}</li> : null}
        {aurora.brightMoon ? <li>{say(lang, "Tungl hátt á lofti, daufari ljós geta horfið í birtuna", "Bright moon, faint lights may be lost in the glow")}</li> : null}
      </ul>
      <h3 className="mt-4 text-base font-semibold">{say(lang, "Dimmir staðir nálægt", "Darker spots nearby")}</h3>
      <ul className="mt-2 flex flex-col gap-2">
        {aurora.spots.map((spot) => (
          <li key={spot.name}>
            <UsageLink
              kind="aurora_spot_click"
              subject={spot.name}
              href={`https://www.openstreetmap.org/${spot.osm.replace(" ", "/")}`}
              className="flex min-h-12 flex-col justify-center rounded-sm px-1 py-2 hover:bg-paper-3"
            >
              <span className="break-words font-semibold">{spot.name}</span>
              <span className="break-words text-sm text-ink-2">
                {[spot.area, spot.km, spot.travel ? say(lang, "um {travel}", "about {travel}", { travel: spot.travel }) : null].filter(Boolean).join(" · ")}
              </span>
            </UsageLink>
          </li>
        ))}
      </ul>
      <h3 className="mt-4 text-base font-semibold">{say(lang, "Hlýja eftir á", "Warm up after")}</h3>
      {aurora.warm.length ? (
        <ul className="mt-2 flex flex-col gap-2">
          {aurora.warm.map((place) => (
            <li key={place.id}>
              {place.href?.startsWith("/") ? (
                <Link href={place.href} className="flex min-h-12 flex-col justify-center rounded-sm px-1 py-2 hover:bg-paper-3">
                  <span className="break-words font-semibold">{place.name}</span>
                  <span className="text-sm text-ink-2">{place.km}</span>
                </Link>
              ) : place.href ? (
                <a href={place.href} className="flex min-h-12 flex-col justify-center rounded-sm px-1 py-2 hover:bg-paper-3" rel="noreferrer">
                  <span className="break-words font-semibold">{place.name}</span>
                  <span className="text-sm text-ink-2">{place.km}</span>
                </a>
              ) : (
                <p className="flex min-h-12 flex-col justify-center px-1 py-2">
                  <span className="break-words font-semibold">{place.name}</span>
                  <span className="text-sm text-ink-2">{place.km}</span>
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2">
          <Link href={aurora.fallbackHref} className="inline-flex min-h-12 items-center font-semibold underline underline-offset-4">
            {say(lang, "Matur og drykkur", "Food and drink")}
          </Link>
        </p>
      )}
      <p className="mt-3 text-sm text-ink-2">
        <a href={VEDUR_AURORA_PAGE} className="inline-flex min-h-12 items-center underline underline-offset-4" rel="noreferrer">
          {say(lang, "Veðurspá: Veðurstofa Íslands", "Forecast: Icelandic Met Office")}
        </a>
      </p>
    </section>
  );
}
