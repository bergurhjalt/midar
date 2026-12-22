import type { Metadata } from "next";
import { AreaLocate } from "@/components/area-locate";
import { BookingButton } from "@/components/booking-button";
import { PatternFallback } from "@/components/cards/pattern-fallback";
import { StoredImage } from "@/components/cards/stored-image";
import { Link } from "@/components/lang";
import { ChipRow } from "@/components/chip-row";
import { Container, PageTitle } from "@/components/ui";
import { dateQueryString, parseDateQuery, walkLabel, type DateQuery } from "@/lib/date-plan";
import { formatPrice, sellerName } from "@/lib/format";
import { toLang, type Lang } from "@/lib/i18n";
import { alternates, openGraph } from "@/lib/seo";
import { formatTime } from "@/lib/time";
import { venueInPhrase } from "@/lib/venue-case";
import { loadEveningPlans } from "@/server/date-plan";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: lang === "en" ? "Ideas for tonight" : "Hugmyndir fyrir kvöldið",
    description: lang === "en" ? "Three evenings from published restaurants and events." : "Þrjú kvöld úr birtum veitingastöðum og viðburðum.",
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

/** "Skoða miða á Tix" when the link goes to the seller; our own event page otherwise. */
function ticketLabel(event: { href: string; external: boolean }, lang: Lang): string {
  const seller = event.external ? sellerName(event.href) : null;
  if (seller) return lang === "en" ? `View tickets on ${seller}` : `Skoða miða á ${seller}`;
  return lang === "en" ? "See the event" : "Skoða viðburðinn";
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
    <Container className="pb-32 sm:pb-8">
      <PageTitle sub={en ? "Three evenings from published listings. No table is held here." : "Þrjú kvöld úr birtum færslum. Borð er ekki tekið frá hér."}>
        {en ? "Ideas for tonight" : "Hugmyndir fyrir kvöldið"}
      </PageTitle>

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
        <ol className="mt-8 grid gap-5 lg:grid-cols-3">
          {plans.map((plan) => {
            const restaurant = plan.steps.find((step) => step.kind === "restaurant");
            const event = plan.steps.find((step) => step.kind === "event");
            const book = restaurant?.action?.kind === "book" ? restaurant.action : null;
            const dinner = restaurant?.when ? formatTime(new Date(restaurant.when), lang) : null;
            const show = event?.when ? formatTime(new Date(event.when), lang) : null;
            const line = [
              dinner && restaurant ? `${dinner} ${en ? "dinner at" : "matur á"} ${restaurant.title}` : restaurant?.title,
              show && event ? `${show} ${event.title}${event.place ? ` ${venueInPhrase(event.place, lang)}` : ""}` : event?.title,
            ]
              .filter(Boolean)
              .join(", ");
            return (
              <li key={plan.id} className="overflow-hidden border border-line">
                <div className="relative aspect-[4/3] bg-paper-2">
                  {plan.picture ? (
                    <StoredImage picture={plan.picture} alt={plan.picture.credit ?? ""} sizes="(min-width: 1024px) 30vw, 100vw" className="absolute inset-0 h-full w-full object-cover" />
                  ) : (
                    <PatternFallback category={plan.categorySlug} />
                  )}
                </div>
                <div className="p-4">
                  <h2 className="text-xl font-semibold">{en ? plan.titleEn : plan.titleIs}</h2>
                  <p className="mt-2 text-sm text-ink-2">{line}</p>
                  <p className="mt-1 text-sm text-ink-2">
                    {[walkLabel(plan.walkMin, lang), price(plan)].filter(Boolean).join(" · ")}
                  </p>
                  {plan.picture?.credit ? <p className="mt-1 text-xs text-ink-2">{plan.picture.origin === "restaurant" ? `${en ? "Photo: " : "Mynd: "}${plan.picture.credit}` : (plan.picture.license ?? plan.picture.credit)}</p> : null}
                  <div className="mt-3 flex flex-col items-start gap-2">
                    {book ? <BookingButton action={book} lang={lang} /> : restaurant ? (
                      <Link href={restaurant.href} className="inline-flex h-12 items-center rounded-sm bg-red px-5 font-semibold text-red-ink">
                        {en ? "See the restaurant" : "Sjá staðinn"}
                      </Link>
                    ) : null}
                    {!book && restaurant?.action?.kind === "call" ? (
                      <a className="inline-flex h-12 items-center font-semibold underline" href={restaurant.action.href}>
                        {en ? "Call" : "Hringja"}
                      </a>
                    ) : null}
                    {event ? (
                      <a className="inline-flex h-12 items-center font-semibold underline" href={event.href} rel={event.external ? "noopener noreferrer" : undefined}>
                        {ticketLabel(event, lang)}
                      </a>
                    ) : null}
                  </div>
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
