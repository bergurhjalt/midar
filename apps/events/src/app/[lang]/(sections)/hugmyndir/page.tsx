import type { Metadata } from "next";
import { AreaLocate } from "@/components/area-locate";
import { PlanCard } from "@/components/plan-card";
import { Link } from "@/components/lang";
import { ChipRow } from "@/components/chip-row";
import { Container, EmptyState, PageTitle, buttonClass } from "@/components/ui";
import { WeatherBlock } from "@/components/weather-block";
import { dateQueryString, parseDateQuery, type DateQuery } from "@/lib/date-plan";
import { toLang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { orderByMood, settingOf, warmUpPlaces } from "@/lib/weather";
import { loadEveningPlans } from "@/server/date-plan";
import { listTonight, searchEvents } from "@/server/data/events";
import { say } from "@/lib/say";
import { loadWeatherSnapshot } from "@/server/weather";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: say(lang, "Hugmyndir fyrir kvöldið: matur og viðburður saman", "Ideas for tonight: dinner and an event together"),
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
  const [tonightPlans, tonight, weather] = await Promise.all([
    loadEveningPlans(query),
    listTonight({}, now, 1),
    loadWeatherSnapshot({ lang, area: query.area, now, fixture: raw.vedur }),
  ]);
  const fallback = query.when === "ikvold" && tonightPlans.length === 0;
  const plansRaw = fallback ? await loadEveningPlans({ ...query, when: "helgin", day: null }) : tonightPlans;
  const plans = orderByMood(plansRaw, weather.mood, (plan) => settingOf({ categorySlug: plan.categorySlug, title: plan.eventTitle }));
  if (weather.aurora) weather.aurora.warm = warmUpPlaces(query.area, now, lang, tonight);
  const otherDayHref = query.when === "helgin" ? hrefFor(query, { when: "ikvold", day: null }) : hrefFor(query, { when: "helgin", day: null });
  const otherTypeHref = hrefFor({ ...query, vibe: "allt", idea: null, budget: "skiptir-ekki" }, {});
  const later = tonight[0] ? null : await searchEvents({ sort: "dags", page: 1, limit: 1 }, now, { from: now, to: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000) }, { skipCount: true });
  const eveningSlug = tonight[0]?.slug ?? later?.items[0]?.slug ?? null;
  const eveningHref = eveningSlug ? `/kvoldid-thitt/${eveningSlug}` : null;
  return (
    <Container className="pb-16 sm:pb-8">
      <PageTitle sub={say(lang, "Þrjú kvöld úr birtum færslum. Borð er ekki tekið frá hér.", "Three evenings from published listings. No table is held here.")}>
        {say(lang, "Hugmyndir fyrir kvöldið", "Ideas for tonight")}
      </PageTitle>
      <WeatherBlock weather={weather} lang={lang} />
      <p className="mb-4">
        {eveningHref ? (
          <Link href={eveningHref} className="inline-flex min-h-12 items-center font-semibold underline underline-offset-4">
            {say(lang, "Kvöldið þitt", "Your evening")}
          </Link>
        ) : null}
      </p>

      <ChipRow label={say(lang, "Síur", "Filters")}>
        {chip(hrefFor(query, { when: "ikvold", day: null }), say(lang, "Í kvöld", "Tonight"), query.when === "ikvold")}
        {chip(hrefFor(query, { when: "helgin", day: null }), say(lang, "Um helgina", "This weekend"), query.when === "helgin")}
        {(
          [
            ["allt", say(lang, "Allt", "Any mood")],
            ["romantiskt", say(lang, "Rómantískt", "Romantic")],
            ["virkt", say(lang, "Virkt", "Active")],
            ["menning", say(lang, "Menning", "Culture")],
            ["matur", say(lang, "Matur", "Food")],
            ["notalegt", say(lang, "Notalegt", "Easy")],
          ] as const
        ).map(([vibe, label]) => chip(hrefFor(query, { vibe, idea: null }), label, query.vibe === vibe && !query.idea))}
        {chip(hrefFor(query, { budget: "med-verdi" }), say(lang, "Með verði", "With a price"), query.budget === "med-verdi")}
        {["Reykjavík", "Kópavogur", "Hafnarfjörður", "Akureyri"].map((town) => chip(hrefFor(query, { area: town }), town, query.area === town))}
        {chip("/hugmyndir?hugmynd=rigning&hvenaer=ikvold", say(lang, "Kvöld í rigningu", "Rainy evening"), query.idea === "rigning")}
        {chip("/hugmyndir?hugmynd=fyrsta&hvenaer=ikvold", say(lang, "Fyrsta kvöldið úti", "First evening out"), query.idea === "fyrsta")}
        <AreaLocate lang={lang} query={dateQueryString(query)} />
      </ChipRow>

      <p className="sr-only" aria-live="polite">
        {plans.length ? (en ? `${plans.length} ideas` : `${plans.length} hugmyndir`) : say(lang, "Engar hugmyndir", "No ideas")}
      </p>

      {fallback && plans.length ? (
        <p className="mt-6 text-ink-2">{say(lang, "Ekkert fannst í kvöld. Hér eru hugmyndir fyrir helgina.", "Nothing fitted tonight. Here are ideas for the weekend.")}</p>
      ) : null}

      {plans.length === 0 ? (
        <div className="mt-8">
          <EmptyState title={say(lang, "Engin hugmynd fannst fyrir þetta kvöld.", "No idea matched this evening.")}>
            <Link href={otherDayHref} className={buttonClass("secondary", "md")}>
              {say(lang, "Annar dagur", "Another day")}
            </Link>
            <Link href={otherTypeHref} className={buttonClass("secondary", "md")}>
              {say(lang, "Önnur tegund", "Another type")}
            </Link>
          </EmptyState>
        </div>
      ) : (
        <ol className="mt-8 grid gap-6 lg:grid-cols-3">
          {plans.map((plan, index) => (
            <li key={plan.id}>
              <PlanCard plan={plan} lang={lang} priority={index === 0} />
            </li>
          ))}
        </ol>
      )}
      {plans.length ? (
        <p className="mt-6">
          <Link className="inline-flex min-h-12 items-center px-1 text-sm font-semibold underline underline-offset-4" href={hrefFor(query, { swap: query.swap + 1 })}>
            {say(lang, "Sýna annað kvöld", "Show another evening")}
          </Link>
        </p>
      ) : null}
    </Container>
  );
}
