import Image from "next/image";
import { BookingButton } from "@/components/booking-button";
import { PatternFallback } from "@/components/cards/pattern-fallback";
import { Link } from "@/components/lang";
import { bookingAction } from "@/lib/booking";
import { hasBookingLink } from "@/lib/date-plan";
import { formatOpeningHours } from "@/lib/opening-hours";
import { cuisineLabel, restaurantLine, restaurantSnapshot, restaurantsByCity } from "@/lib/restaurants";
import { placeName, rankAreas } from "@/lib/place-name";
import { slugForRestaurant } from "@/lib/restaurant-slug";
import type { Lang } from "@/lib/i18n";

export function RestaurantList({ lang, area, cuisine, all = false }: { lang: Lang; area?: string; cuisine?: string; all?: boolean }) {
  const en = lang === "en";
  const places = restaurantSnapshot.places
    .filter((place) => !area || placeName(place.city) === placeName(area))
    .filter((place) => !cuisine || (place.cuisine ?? "").split(";").some((part) => part.trim().toLowerCase() === cuisine))
    .sort((a, b) => Number(hasBookingLink(b)) - Number(hasBookingLink(a)) || a.name.localeCompare(b.name, "is"));
  const shown = all ? places : places.slice(0, 24);
  const groups = restaurantsByCity(shown);
  const cities = rankAreas(restaurantSnapshot.places.map((place) => place.city));
  const cuisines = [...new Set(restaurantSnapshot.places.flatMap((place) => (place.cuisine ?? "").split(";").map((part) => part.trim().toLowerCase()).filter(Boolean)))].slice(0, 8);
  const href = (next: { svaedi?: string; eldhus?: string }) => {
    const q = new URLSearchParams();
    const merged = { svaedi: area ?? "allt", eldhus: cuisine, ...next };
    for (const [key, value] of Object.entries(merged)) if (value) q.set(key, value);
    const str = q.toString();
    return str ? `/matur-og-drykkur?${str}` : "/matur-og-drykkur";
  };
  return (
    <section className="mt-5" aria-labelledby="ut-ad-borda">
      <h2 id="ut-ad-borda" className="sr-only">
        {en ? "Eating out" : "Út að borða"}
      </h2>
      <p>
        <Link href="/hugmyndir?hvenaer=ikvold&vibe=matur" className="inline-flex h-12 items-center rounded-sm bg-red px-5 font-semibold text-red-ink">
          {en ? "Book a table tonight" : "Bóka borð í kvöld"}
        </Link>
      </p>
      <p className="mt-3 text-sm text-ink-2">{en ? "Restaurants with a booking link are listed first. Availability is not shown." : "Staðir með bókunartengli eru fyrst. Framboð er ekki birt."}</p>
      <nav aria-label={en ? "Area" : "Svæði"} className="rail -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {cities.map((city) => (
          <Link key={city} href={href({ svaedi: city })} className={`inline-flex h-12 shrink-0 items-center rounded-sm border px-3 text-sm font-semibold ${placeName(area) === city ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{city}</Link>
        ))}
        <Link href={href({ svaedi: "allt" })} className={`inline-flex h-12 shrink-0 items-center whitespace-nowrap rounded-sm border px-3 text-sm font-semibold ${!area ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{en ? "All areas" : "Öll svæði"}</Link>
      </nav>
      <nav aria-label={en ? "Cuisine" : "Eldhús"} className="rail -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        <Link href={href({ eldhus: undefined })} className={`inline-flex h-12 shrink-0 items-center whitespace-nowrap rounded-sm border px-3 text-sm font-semibold ${!cuisine ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{en ? "All food" : "Allur matur"}</Link>
        {cuisines.map((key) => {
          const label = cuisineLabel(key, lang);
          const titled = label.charAt(0).toLocaleUpperCase(lang === "is" ? "is-IS" : "en-GB") + label.slice(1);
          return (
            <Link key={key} href={href({ eldhus: key })} className={`inline-flex h-12 shrink-0 items-center whitespace-nowrap rounded-sm border px-3 text-sm font-semibold ${cuisine === key ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{titled}</Link>
          );
        })}
      </nav>
      {places.length === 0 ? (
        <p className="mt-6">
          {en ? "No restaurant matches that area and cooking. " : "Enginn staður passar við það svæði og eldhús. "}
          <Link href="/matur-og-drykkur" className="font-semibold underline">{en ? "Show every restaurant" : "Sýna alla staði"}</Link>
        </p>
      ) : null}
      {!all && places.length > shown.length ? (
        <p className="mt-4">
          <Link href={`/matur-og-drykkur?svaedi=${encodeURIComponent(area ?? "Reykjavík")}${cuisine ? `&eldhus=${encodeURIComponent(cuisine)}` : ""}&allt=1`} className="inline-flex h-12 items-center font-semibold underline">
            {en ? `Show all ${places.length} restaurants` : `Sýna alla ${places.length} staði`}
          </Link>
        </p>
      ) : null}
      <div className="mt-6 flex flex-col gap-8">
        {groups.map((group) => (
          <section key={group.city || "unknown"}>
            <h3 className="text-sm font-semibold text-ink-2">{group.city || (en ? "Town not stated" : "Staður ekki skráður")}</h3>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {group.places.map((place) => (
                <li key={place.website} className="border border-line p-4">
                  <div className="relative mb-3 h-24 overflow-hidden bg-paper-3 sm:h-28">
                    {place.image ? <Image src={place.image} alt="" fill className="object-cover" sizes="(min-width: 640px) 50vw, 100vw" /> : <PatternFallback category="matur-og-drykkur" />}
                  </div>
                  {place.image && place.bookingProvider ? <p className="mb-2 text-xs text-ink-3">Mynd: {place.name} / {place.bookingProvider === "dineout" ? "dineout.is" : "noona.is"}</p> : null}
                  <p className="font-semibold">{place.name}</p>
                  <p className="mt-1 text-sm text-ink-2">{restaurantLine(place, lang)}</p>
                  {formatOpeningHours(place.openingHours, lang) ? (
                    <p className="mt-1 text-sm text-ink-2">{formatOpeningHours(place.openingHours, lang)}</p>
                  ) : null}
                  <div className="mt-3">
                    <BookingButton action={bookingAction(place)} lang={lang} />
                  </div>
                  {slugForRestaurant(place) ? (
                    <Link className="mt-1 inline-flex h-12 items-center font-semibold underline" href={`/matur-og-drykkur/${slugForRestaurant(place)}`}>
                      {en ? "Restaurant page" : "Síða staðarins"}
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="mt-6 text-sm text-ink-2">
        {en ? "Data" : "Gögn"} ©{" "}
        <a className="underline" href="https://www.openstreetmap.org/copyright" rel="noopener noreferrer">
          OpenStreetMap contributors
        </a>
        , ODbL. {restaurantSnapshot.extracted}. {en ? "Hours appear only when the map data states them. No prices are listed." : "Opnunartími sést aðeins þegar kortagögnin nefna hann. Ekkert verð er birt."}
      </p>
    </section>
  );
}
