import type { Metadata } from "next";
import { DayList } from "@/components/day-list";
import { RestaurantList } from "@/components/restaurant-list";
import { Container } from "@/components/ui";
import { categoryDef, categoryLabel } from "@/lib/categories";
import { toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { startOfDay } from "@/lib/time";
import { listByDay } from "@/server/data/events";
import { forLang, say } from "@/lib/say";

export const revalidate = 300;

const INTRO = { is: "Veitingastaðir sem taka við bókunum á netinu. Matarviðburðir eru neðar á síðunni.", en: "Restaurants that take bookings online. Food events are further down the page." };
const category = categoryDef("matur-og-drykkur")!;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: say(lang, "Matur og drykkur: veitingastaðir og matarviðburðir", "Food and drink: restaurants and food events"),
    description: lang === "en"
      ? "Restaurants that take bookings online, with food events further down the page. A table is not held here: the link opens the restaurant booking page."
      : "Veitingastaðir sem taka við bókunum á netinu. Matarviðburðir eru neðar á síðunni. Borð er ekki tekið frá hér: hlekkurinn fer á bókunarsíðu staðarins.",
    alternates: alternates(category.path, lang),
    openGraph: openGraph({ path: category.path, lang }),
  };
}

export default async function Page({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const sp = await searchParams;
  const one = (key: string) => {
    const value = sp[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const area = one("svaedi") ?? "Reykjavík";
  const events = await listByDay({ category: category.slug }, { from: startOfDay(new Date()), days: 14, perDay: 8 });
  return (
    <Container>
      <header className="pt-6">
        <h1 className="plakat text-4xl sm:text-5xl" style={{ color: category.ink }}>
          {categoryLabel(category, lang)}
        </h1>
        <p className="mt-2 max-w-2xl text-ink-2">{forLang(lang, INTRO)}</p>
      </header>
      <RestaurantList lang={lang} area={area === "allt" ? undefined : area} cuisine={one("eldhus")} all={one("allt") === "1"} />
      {events.groups.length ? (
        <section className="mt-12" aria-labelledby="matarvidburdir">
          <h2 id="matarvidburdir" className="text-lg font-semibold">
            {say(lang, "Matarviðburðir", "Food events")}
          </h2>
          <div className="mt-4">
            <DayList groups={events.groups} lang={lang} ink={category.ink} now={new Date()} />
          </div>
        </section>
      ) : null}
    </Container>
  );
}
