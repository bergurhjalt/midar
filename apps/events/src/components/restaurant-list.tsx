import { BookingButton } from "@/components/booking-button";
import { PatternFallback } from "@/components/cards/pattern-fallback";
import { Link } from "@/components/lang";
import { bookingAction } from "@/lib/booking";
import { hasBookingLink } from "@/lib/date-plan";
import { formatOpeningHours } from "@/lib/opening-hours";
import { cuisineLabel, restaurantLine, restaurantSnapshot, restaurantsByCity } from "@/lib/restaurants";
import { slugForRestaurant } from "@/lib/restaurant-slug";
import type { Lang } from "@/lib/i18n";

export function RestaurantList({ lang, area, cuisine }: { lang: Lang; area?: string; cuisine?: string }) {
  const en = lang === "en";
  const places = restaurantSnapshot.places
    .filter((place) => !area || (place.city ?? "").toLocaleLowerCase("is") === area.toLocaleLowerCase("is"))
    .filter((place) => !cuisine || (place.cuisine ?? "").split(";").some((part) => part.trim().toLowerCase() === cuisine))
    .sort((a, b) => Number(hasBookingLink(b)) - Number(hasBookingLink(a)) || a.name.localeCompare(b.name, "is"));
  const groups = restaurantsByCity(places);
  const cities = [...new Set(restaurantSnapshot.places.map((place) => place.city).filter((city): city is string => Boolean(city)))].sort((a, b) => a.localeCompare(b, "is")).slice(0, 8);
  const cuisines = [...new Set(restaurantSnapshot.places.flatMap((place) => (place.cuisine ?? "").split(";").map((part) => part.trim().toLowerCase()).filter(Boolean)))].slice(0, 8);
  const href = (next: { svaedi?: string; eldhus?: string }) => {
    const q = new URLSearchParams();
    const merged = { svaedi: area, eldhus: cuisine, ...next };
    for (const [key, value] of Object.entries(merged)) if (value) q.set(key, value);
    const str = q.toString();
    return str ? `/matur-og-drykkur?${str}` : "/matur-og-drykkur";
  };
  return (
    <section className="mt-10" aria-labelledby="ut-ad-borda">
      <h2 id="ut-ad-borda" className="plakat text-2xl sm:text-3xl">
        {en ? "Eating out" : "Út að borða"}
      </h2>
      <p className="mt-4">
        <Link href="/hugmyndir?hvenaer=ikvold&vibe=matur" className="inline-flex h-12 items-center rounded-sm bg-red px-5 font-semibold text-red-ink">
          {en ? "Book a table tonight" : "Bóka borð í kvöld"}
        </Link>
      </p>
      <p className="mt-3 text-sm text-ink-2">{en ? "Restaurants with a booking link are listed first. Availability is not shown." : "Staðir með bókunartengli eru fyrst. Framboð er ekki birt."}</p>
      <nav aria-label={en ? "Area" : "Svæði"} className="mt-4 flex flex-wrap gap-2">
        <Link href={href({ svaedi: undefined })} className={`inline-flex h-12 items-center rounded-sm border px-3 text-sm font-semibold ${!area ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{en ? "All areas" : "Öll svæði"}</Link>
        {cities.map((city) => (
          <Link key={city} href={href({ svaedi: city })} className={`inline-flex h-12 items-center rounded-sm border px-3 text-sm font-semibold ${area === city ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{city}</Link>
        ))}
      </nav>
      <nav aria-label={en ? "Cuisine" : "Eldhús"} className="mt-2 flex flex-wrap gap-2">
        <Link href={href({ eldhus: undefined })} className={`inline-flex h-12 items-center rounded-sm border px-3 text-sm font-semibold ${!cuisine ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{en ? "All cooking" : "Allt eldhús"}</Link>
        {cuisines.map((key) => (
          <Link key={key} href={href({ eldhus: key })} className={`inline-flex h-12 items-center rounded-sm border px-3 text-sm font-semibold ${cuisine === key ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{cuisineLabel(key, lang)}</Link>
        ))}
      </nav>
      <p className="mt-2 max-w-2xl text-ink-2">
        {en
          ? "Places from OpenStreetMap that publish their own website. Hours appear only when the map data states them. No prices are listed."
          : "Staðir úr OpenStreetMap sem birta eigin vef. Opnunartími sést aðeins þegar kortagögnin nefna hann. Ekkert verð er birt."}
      </p>
      <p className="mt-2 text-sm text-ink-2">
        {en ? "Data" : "Gögn"} ©{" "}
        <a className="underline" href="https://www.openstreetmap.org/copyright" rel="noopener noreferrer">
          OpenStreetMap contributors
        </a>
        , ODbL. {restaurantSnapshot.extracted}.
      </p>
      {places.length === 0 ? (
        <p className="mt-6">
          {en ? "No restaurant matches that area and cooking. " : "Enginn staður passar við það svæði og eldhús. "}
          <Link href="/matur-og-drykkur" className="font-semibold underline">{en ? "Show every restaurant" : "Sýna alla staði"}</Link>
        </p>
      ) : null}
      <div className="mt-6 flex flex-col gap-8">
        {groups.map((group) => (
          <section key={group.city || "unknown"}>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-ink-2">{group.city || (en ? "Town not stated" : "Staður ekki skráður")}</h3>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {group.places.map((place) => (
                <li key={place.website} className="border border-line p-4">
                  <div className="relative mb-3 aspect-[16/7] overflow-hidden bg-paper-3" aria-hidden>
                    <PatternFallback category="matur-og-drykkur" />
                  </div>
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
    </section>
  );
}
