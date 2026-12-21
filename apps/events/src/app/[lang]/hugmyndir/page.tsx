import type { Metadata } from "next";
import { AreaLocate } from "@/components/area-locate";
import { BookingButton } from "@/components/booking-button";
import { GeneratedPoster } from "@/components/cards/generated-poster";
import { StoredImage } from "@/components/cards/stored-image";
import { Link } from "@/components/lang";
import { Container, PageTitle } from "@/components/ui";
import { dateQueryString, parseDateQuery, type DateQuery } from "@/lib/date-plan";
import { formatPrice } from "@/lib/format";
import { toLang } from "@/lib/i18n";
import { alternates } from "@/lib/seo";
import { formatTime } from "@/lib/time";
import { loadEveningPlans } from "@/server/date-plan";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: lang === "en" ? "Ideas for tonight" : "Hugmyndir fyrir kvöldið",
    description: lang === "en" ? "Three evenings from published restaurants and events." : "Þrjú kvöld úr birtum veitingastöðum og viðburðum.",
    alternates: alternates("/hugmyndir", lang),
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
  const query = parseDateQuery(await searchParams);
  const plans = await loadEveningPlans(query);
  const price = (plan: (typeof plans)[number]) => formatPrice(plan.priceMin, plan.priceMax, false, lang);
  return (
    <Container>
      <PageTitle sub={en ? "Three evenings from published listings. No table is held here." : "Þrjú kvöld úr birtum færslum. Borð er ekki tekið frá hér."}>
        {en ? "Ideas for tonight" : "Hugmyndir fyrir kvöldið"}
      </PageTitle>

      <div className="rail -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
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
        {chip(hrefFor(query, { budget: "med-verdi" }), en ? "Price stated" : "Verð skráð", query.budget === "med-verdi")}
        {["Reykjavík", "Kópavogur", "Hafnarfjörður", "Akureyri"].map((town) => chip(hrefFor(query, { area: town }), town, query.area === town))}
        {chip("/hugmyndir?hugmynd=rigning&hvenaer=ikvold", en ? "Rainy evening" : "Kvöld í rigningu", query.idea === "rigning")}
        {chip("/hugmyndir?hugmynd=fyrsta&hvenaer=ikvold", en ? "First evening out" : "Fyrsta kvöldið úti", query.idea === "fyrsta")}
      </div>
      <AreaLocate lang={lang} query={dateQueryString(query)} />

      {plans.length === 0 ? (
        <p className="mt-8">{en ? "No published restaurant and event pair matches that. Try another time or town." : "Ekkert birt par af stað og viðburði passar. Prófaðu annan tíma eða stað."}</p>
      ) : (
        <ol className="mt-8 grid gap-5 lg:grid-cols-3">
          {plans.map((plan) => {
            const restaurant = plan.steps.find((step) => step.kind === "restaurant");
            const event = plan.steps.find((step) => step.kind === "event");
            const walk = restaurant?.distanceKm;
            return (
              <li key={plan.id} className="overflow-hidden border border-line">
                <div className="relative aspect-[4/3] bg-paper-2">
                  {plan.picture ? (
                    <StoredImage picture={plan.picture} alt="" sizes="(min-width: 1024px) 30vw, 100vw" className="absolute inset-0 h-full w-full object-cover" />
                  ) : (
                    <GeneratedPoster title={plan.eventTitle} category={plan.categorySlug} lang={lang} />
                  )}
                </div>
                <div className="p-4">
                  <h2 className="text-xl font-semibold">{en ? plan.titleEn : plan.titleIs}</h2>
                  <p className="mt-2 text-sm text-ink-2">
                    {[
                      event?.when ? `${formatTime(new Date(event.when), lang)} ${en ? "event" : "viðburður"}` : null,
                      walk != null ? `${walk.toLocaleString(en ? "en-GB" : "is-IS", { maximumFractionDigits: 1 })} km` : null,
                      price(plan),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <div className="mt-3">{restaurant?.action ? <BookingButton action={restaurant.action} lang={lang} /> : null}</div>
                  <Link className="mt-2 inline-flex h-12 items-center font-semibold underline" href={hrefFor(query, { swap: query.swap + 1 })}>
                    {en ? "Show another evening" : "Sýna annað kvöld"}
                  </Link>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Container>
  );
}
