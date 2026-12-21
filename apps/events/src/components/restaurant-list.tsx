import { restaurantLine, restaurantSnapshot, restaurantsByCity } from "@/lib/restaurants";
import type { Lang } from "@/lib/i18n";

export function RestaurantList({ lang }: { lang: Lang }) {
  const groups = restaurantsByCity();
  const en = lang === "en";
  return (
    <section className="mt-10" aria-labelledby="ut-ad-borda">
      <h2 id="ut-ad-borda" className="plakat text-2xl sm:text-3xl">
        {en ? "Eating out" : "Út að borða"}
      </h2>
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
                <li key={place.id} className="border border-line p-4">
                  <p className="font-semibold">{place.name}</p>
                  <p className="mt-1 text-sm text-ink-2">{restaurantLine(place, lang)}</p>
                  {place.openingHours ? (
                    <p className="mt-1 text-sm text-ink-2">
                      {en ? "Hours in OpenStreetMap: " : "Opnunartími í OpenStreetMap: "}
                      {place.openingHours}
                    </p>
                  ) : null}
                  <a className="mt-2 inline-flex h-12 items-center font-semibold underline" href={place.website} rel="noopener noreferrer">
                    {en ? "Restaurant website" : "Vefur staðarins"}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}
