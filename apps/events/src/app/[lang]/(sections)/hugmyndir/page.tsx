import type { Metadata } from "next";
import { PlanTitle } from "@/components/plan-title";
import { AreaLocate } from "@/components/area-locate";
import { PlaceCard } from "@/components/cards/place-card";
import { Link } from "@/components/lang";
import { ChipRow } from "@/components/chip-row";
import { Container, PageTitle } from "@/components/ui";
import { dateQueryString, parseDateQuery, walkLabel, type DateQuery } from "@/lib/date-plan";
import { formatPrice } from "@/lib/format";
import { toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { formatTime } from "@/lib/time";
import { venueInPhrase } from "@/lib/venue-case";
import { loadEveningPlans } from "@/server/date-plan";
import { listTonight, searchEvents } from "@/server/data/events";
import { loadWeatherSnapshot } from "@/server/weather";
import { WeatherBlock } from "@/components/weather-block";
import { orderByMood, settingOf, warmUpPlaces } from "@/lib/weather";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: lang === "en" ? "Ideas for tonight: dinner and an event together" : "Hugmyndir fyrir kvöldið: matur og viðburður saman",
    description: lang === "en"
      ? "Three evenings from published restaurants and events. No table is held here: each plan links to the restaurant and the event. Pick tonight or the weekend."
      : "Þrjú kvöld úr birtum veitingastöðum og viðburðum. Borð er ekki tekið frá hér: hvert plan vísar á staðinn og viðburðinn. Veldu í kvöld eða helgina.",
    alternates: alternates("/hugmyndir", lang), openGraph: openGraph({ path: "/hugmyndir", lang }),
  };
}

function chip(href: string, label: string, active: boolean) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={`inline-flex h-12 shrink-0 items-center rounded-sm border px-3 text-sm font-semibold ${active ? "border-ink bg-ink text-paper" : "border-line-strong bg-paper-2"}`}
    >
      {label}
    </Link>
  );
}

function hrefFor(query: DateQuery, patch: Partial<DateQuery>): string {
  return `/hugmyndir?${dateQueryString({ ...query, ...patch })}`;
}

export default async function IdeasPage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const en = lang === "en";
  const raw = await searchParams;
  const query = parseDateQuery(raw);
  const now = new Date();
  const [plansRaw, tonight, weather] = await Promise.all([
    loadEveningPlans(query),
    listTonight({}, now, 1),
    loadWeatherSnapshot({ lang, area: query.area, now, fixture: raw.vedur }),
  ]);
  if (weather.aurora) weather.aurora.warm = warmUpPlaces(query.area, now, lang, tonight);
  const plans = orderByMood(plansRaw, weather.mood, (plan) => settingOf({ categorySlug: plan.categorySlug, title: plan.eventTitle }));
  const later = tonight[0] ? null : await searchEvents({ sort: "dags", page: 1, limit: 1 }, now, { from: now, to: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000) }, { skipCount: true });
  const eveningSlug = tonight[0]?.slug ?? later?.items[0]?.slug ?? null;
  const eveningHref = eveningSlug ? `/kvoldid-thitt/${eveningSlug}` : null;
  const price = (plan: (typeof plans)[number]) => formatPrice(plan.priceMin, plan.priceMax, false, lang);
  return (
    <Container className="pb-32 sm:pb-8">
      <PageTitle sub={en ? "Three evenings from published listings. No table is held here." : "Þrjú kvöld úr birtum færslum. Borð er ekki tekið frá hér."}>
        {en ? "Ideas for tonight" : "Hugmyndir fyrir kvöldið"}
      </PageTitle>
      <WeatherBlock weather={weather} lang={lang} />
      <p className="mb-4">
        {eveningHref ? (
          <Link href={eveningHref} className="inline-flex min-h-12 items-center font-semibold underline underline-offset-4">
            {en ? "Your evening" : "Kvöldið þitt"}
          </Link>
        ) : null}
      </p>

      <ChipRow label={en ? "Filters" : "Síur"}>
        {chip(hrefFor(query, { when: "ikvold", day: null }), en ? "Tonight" : "Í kvöld", query.when === "ikvold")}
        {chip(hrefFor(query, { when: "helgin", day: null }), en ? "This weekend" : "Um helgina", query.when === "helgin")}
        {(
          [
            ["allt", en ? "Any mood" : "Allt"],
            ["romantiskt", en ? "Romantic" : "Rómantískt"],
            ["virkt", en ? "Active" : "Virkt"],
            ["menning", en ? "Culture" : "Menning"],
            ["matur", en ? "Food" : "Matur"],
            ["notalegt", en ? "Easy" : "Notalegt"],
          ] as const
        ).map(([vibe, label]) => chip(hrefFor(query, { vibe, idea: null }), label, query.vibe === vibe && !query.idea))}
        {chip(hrefFor(query, { budget: "med-verdi" }), en ? "With a price" : "Með verði", query.budget === "med-verdi")}
        {["Reykjavík", "Kópavogur", "Hafnarfjörður", "Akureyri"].map((town) => chip(hrefFor(query, { area: town }), town, query.area === town))}
        {chip("/hugmyndir?hugmynd=rigning&hvenaer=ikvold", en ? "Rainy evening" : "Kvöld í rigningu", query.idea === "rigning")}
        {chip("/hugmyndir?hugmynd=fyrsta&hvenaer=ikvold", en ? "First evening out" : "Fyrsta kvöldið úti", query.idea === "fyrsta")}
        <AreaLocate lang={lang} query={dateQueryString(query)} />
      </ChipRow>

      {plans.length === 0 ? (
        <p className="mt-8">{en ? "No published restaurant and event pair matches that. Try another time or town." : "Ekkert birt par af stað og viðburði passar. Prófaðu annan tíma eða stað."}</p>
      ) : (
        <ol className="mt-8 grid gap-4 lg:grid-cols-3">
          {plans.map((plan, index) => {
            const restaurant = plan.steps.find((step) => step.kind === "restaurant");
            const event = plan.steps.find((step) => step.kind === "event");
            const dinner = restaurant?.when ? formatTime(new Date(restaurant.when), lang) : null;
            const show = event?.when ? formatTime(new Date(event.when), lang) : null;
            const slug = event?.href.match(/\/vidburdir\/([^/?#]+)/)?.[1];
            const picture = plan.picture && plan.picture.variants.length > 0 ? plan.picture : null;
            const line = [
              dinner && restaurant ? `${dinner} ${en ? "dinner at" : "matur á"} ${restaurant.title}` : restaurant?.title,
              show && event ? `${show} ${event.title}${event.place ? ` ${venueInPhrase(event.place, lang)}` : ""}` : event?.title,
            ]
              .filter(Boolean)
              .join(", ");
            return (
              <li key={plan.id}>
                <PlaceCard
                  priority={index === 0}
                  href={slug ? `/kvoldid-thitt/${slug}` : hrefFor(query, {})}
                  lang={lang}
                  heading="h2"
                  title={en ? plan.titleEn : plan.titleIs}
                  titleNode={<PlanTitle plan={plan} en={en} />}
                  lines={[line, [walkLabel(plan.walkMin, lang), price(plan)].filter(Boolean).join(" · ")]}
                  picture={picture}
                  credit={picture?.origin === "restaurant" ? picture.credit : undefined}
                  aspect="aspect-[4/3]"
                  poster={{ category: plan.categorySlug ?? "matur-og-drykkur", line: query.area }}
                  sizes="(min-width: 1024px) 380px, 100vw"
                  card="plan"
                  actions={
                    <span className="inline-flex min-h-12 w-full items-center justify-center rounded-sm bg-red px-4 text-base font-semibold text-red-ink">
                      {en ? "Your evening" : "Kvöldið þitt"}
                    </span>
                  }
                />
              </li>
            );
          })}
        </ol>
      )}
    </Container>
  );
}
