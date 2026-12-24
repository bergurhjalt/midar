import { BookingActionButton } from "@/components/booking-action";
import { ExternalLink } from "@/components/external-link";
import { PlaceCard } from "@/components/cards/place-card";
import { Link } from "@/components/lang";
import { bookingAction, bookingProviderOf } from "@/lib/booking";
import { hasBookingLink } from "@/lib/date-plan";
import { formatNumericDate } from "@/lib/format";
import { formatOpeningHours } from "@/lib/opening-hours";
import { committedRestaurant } from "@/lib/image-manifest";
import { filePicture } from "@/lib/images";
import { cuisineLabel, restaurantLine, restaurantSnapshot, restaurantsByCity, separateBookingLocations } from "@/lib/restaurants";
import { ChipRow } from "@/components/chip-row";
import { placeName, rankAreas } from "@/lib/place-name";
import { slugForRestaurant } from "@/lib/restaurant-slug";
import type { Lang } from "@/lib/i18n";
import { say } from "@/lib/say";

function showAllLabel(lang: Lang, n: number): string {
  if (lang === "is") return `Sýna alla ${n} staði`;
  if (lang === "en") return `Show all ${n} restaurants`;
  const labels = { de: `Alle ${n} Restaurants zeigen`, fr: `Afficher les ${n} restaurants`, es: `Mostrar los ${n} restaurantes`, it: `Mostra tutti i ${n} ristoranti`, pl: `Pokaż wszystkie restauracje (${n})`, zh: `显示全部 ${n} 家餐厅`, ja: `${n} 軒のレストランをすべて表示` };
  return labels[lang];
}

export function RestaurantList({ lang, area, cuisine, all = false }: { lang: Lang; area?: string; cuisine?: string; all?: boolean }) {
  const places = restaurantSnapshot.places
    .filter((place) => !area || placeName(place.city) === placeName(area))
    .filter((place) => !cuisine || (place.cuisine ?? "").split(";").some((part) => part.trim().toLowerCase() === cuisine))
    .sort((a, b) => Number(Boolean(filePicture(b.image ?? committedRestaurant(b.id), b.name))) - Number(Boolean(filePicture(a.image ?? committedRestaurant(a.id), a.name))) || Number(hasBookingLink(b)) - Number(hasBookingLink(a)) || a.name.localeCompare(b.name, "is"));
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
    <section className="mt-5" aria-labelledby="ut-ad-borda" id="stadir">
      <h2 id="ut-ad-borda" className="sr-only">
        {say(lang, "Út að borða", "Eating out")}
      </h2>
      <p>
        <Link href="#stadir" className="inline-flex min-h-12 items-center rounded-sm bg-ink px-5 font-semibold text-paper">
          {say(lang, "Panta borð", "Book a table")}
        </Link>
      </p>
      <p className="mt-3 text-sm text-ink-2">{say(lang, "Staðir sem taka við bókunum á netinu eru fyrstir. Laus borð sérðu á bókunarsíðu staðarins.", "Places that take bookings online are listed first. Available tables are on the place's booking page.")}</p>
      <ChipRow label={say(lang, "Svæði", "Area")} className="mt-4">
        {cities.map((city) => (
          <Link key={city} href={href({ svaedi: city })} className={`inline-flex h-12 shrink-0 items-center rounded-sm border px-3 text-sm font-semibold ${placeName(area) === city ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{city}</Link>
        ))}
        <Link href={href({ svaedi: "allt" })} className={`inline-flex h-12 shrink-0 items-center whitespace-nowrap rounded-sm border px-3 text-sm font-semibold ${!area ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{say(lang, "Öll svæði", "All areas")}</Link>
      </ChipRow>
      <ChipRow label={say(lang, "Eldhús", "Cuisine")} className="mt-2">
        <Link href={href({ eldhus: undefined })} className={`inline-flex h-12 shrink-0 items-center whitespace-nowrap rounded-sm border px-3 text-sm font-semibold ${!cuisine ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{say(lang, "Allur matur", "All food")}</Link>
        {cuisines.map((key) => {
          const label = cuisineLabel(key, lang);
          const titled = label.charAt(0).toLocaleUpperCase(lang === "zh" ? "zh-Hans" : lang === "ja" ? "ja-JP" : lang === "is" ? "is-IS" : lang === "en" ? "en-GB" : lang) + label.slice(1);
          return (
            <Link key={key} href={href({ eldhus: key })} className={`inline-flex h-12 shrink-0 items-center whitespace-nowrap rounded-sm border px-3 text-sm font-semibold ${cuisine === key ? "border-ink bg-ink text-paper" : "border-line-strong"}`}>{titled}</Link>
          );
        })}
      </ChipRow>
      {places.length === 0 ? (
        <p className="mt-6">
          {say(lang, "Enginn staður passar við það svæði og eldhús. ", "No restaurant matches that area and cooking. ")}
          <Link href="/matur-og-drykkur" className="font-semibold underline">{say(lang, "Sýna alla staði", "Show every restaurant")}</Link>
        </p>
      ) : null}
      {!all && places.length > shown.length ? (
        <p className="mt-4">
          <Link href={`/matur-og-drykkur?svaedi=${encodeURIComponent(area ?? "Reykjavík")}${cuisine ? `&eldhus=${encodeURIComponent(cuisine)}` : ""}&allt=1`} className="inline-flex h-12 items-center font-semibold underline">
            {showAllLabel(lang, places.length)}
          </Link>
        </p>
      ) : null}
      <div className="mt-6 flex flex-col gap-8">
        {groups.map((group, gi) => (
          <section key={group.city || "unknown"}>
            <h3 className="text-sm font-semibold text-ink-2">{group.city || (say(lang, "Staður ekki skráður", "Town not stated"))}</h3>
            <ul className="mt-3 grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 lg:gap-6">
              {group.places.map((place, pi) => {
                const slug = slugForRestaurant(place);
                const provider = place.bookingProvider === "dineout" ? "dineout.is" : place.bookingProvider === "noona" ? "noona.is" : null;
                const picture = filePicture(place.image ?? committedRestaurant(place.id), provider ? `${place.name} / ${provider}` : place.name);
                const action = bookingAction(place);
                return (
                  <li key={place.website}>
                    <PlaceCard
                      priority={gi === 0 && pi === 0}
                      href={slug ? `/matur-og-drykkur/${slug}` : place.website}
                      external={!slug}
                      lang={lang}
                      title={place.name}
                      lines={[restaurantLine(place, lang), formatOpeningHours(place.openingHours, lang)]}
                      picture={picture}
                      poster={{ category: "matur-og-drykkur", line: placeName(place.city) }}
                      card="restaurant"
                      actions={
                        slug && action ? (
                          <BookingActionButton
                            action={action}
                            lang={lang}
                            placeName={place.name}
                            provider={bookingProviderOf(place)}
                            locationChoices={separateBookingLocations(place)}
                            showProvider
                          />
                        ) : null
                      }
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <p className="mt-6 text-sm text-ink-2">
        {say(lang, "Gögn", "Data")} ©{" "}
        <ExternalLink lang={lang} className="underline" href="https://www.openstreetmap.org/copyright">
          OpenStreetMap contributors
        </ExternalLink>
        , ODbL. {formatNumericDate(restaurantSnapshot.extracted)}. {say(lang, "Opnunartími sést aðeins þegar kortagögnin nefna hann. Ekkert verð er birt.", "Hours appear only when the map data states them. No prices are listed.")}
      </p>
    </section>
  );
}
