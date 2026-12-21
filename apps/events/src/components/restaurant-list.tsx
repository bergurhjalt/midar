import { BookingButton } from "@/components/booking-button";
import { GeneratedPoster } from "@/components/cards/generated-poster";
import { Link } from "@/components/lang";
import { bookingAction } from "@/lib/booking";
import { restaurantLine, restaurantSnapshot, restaurantsByCity } from "@/lib/restaurants";
import { slugForRestaurant } from "@/lib/restaurant-slug";
import type { Lang } from "@/lib/i18n";

export function RestaurantList({ lang }: { lang: Lang }) {
  const groups = restaurantsByCity();
  const en = lang === "en";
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
      <div className="mt-6 flex flex-col gap-8">
        {groups.map((group) => (
          <section key={group.city || "unknown"}>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-ink-2">{group.city || (en ? "Town not stated" : "Staður ekki skráður")}</h3>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {group.places.map((place) => (
                <li key={place.website} className="border border-line p-4">
                  <div className="relative mb-3 aspect-[16/7] overflow-hidden bg-paper-3" aria-hidden>
                    <GeneratedPoster title={place.name} category="matur-og-drykkur" lang={lang} />
                  </div>
                  <p className="font-semibold">{place.name}</p>
                  <p className="mt-1 text-sm text-ink-2">{restaurantLine(place, lang)}</p>
                  {place.openingHours ? (
                    <p className="mt-1 text-sm text-ink-2">
                      {en ? "Hours in OpenStreetMap: " : "Opnunartími í OpenStreetMap: "}
                      {place.openingHours}
                    </p>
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
