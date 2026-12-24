import type { Metadata } from "next";
import { PlanTitle } from "@/components/plan-title";
import { AreaLocate } from "@/components/area-locate";
import { BookingButton } from "@/components/booking-button";
import { PlaceCard } from "@/components/cards/place-card";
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

const quiet = "inline-flex h-12 items-center rounded-sm border border-line-strong bg-paper px-4 text-sm font-semibold hover:bg-paper-3";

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
      <p className="mb-4">
        <Link href="/vidburdir" className="inline-flex min-h-12 items-center font-semibold underline underline-offset-4">
          {en ? "Your evening" : "Kvöldið þitt"}
        </Link>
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
              <li key={plan.id}>
                <PlaceCard
                  priority={index === 0}
                  href={restaurant?.href ?? event?.href ?? hrefFor(query, {})}
                  external={Boolean(!restaurant && event?.external)}
                  lang={lang}
                  heading="h2"
                  title={en ? plan.titleEn : plan.titleIs}
                  titleNode={<PlanTitle plan={plan} en={en} />}
                  lines={[line, [walkLabel(plan.walkMin, lang), price(plan)].filter(Boolean).join(" · ")]}
                  picture={plan.picture}
                  credit={plan.picture?.origin === "restaurant" ? plan.picture.credit : undefined}
                  aspect="aspect-[4/3]"
                  poster={{ category: plan.categorySlug, line: query.area }}
                  sizes="(min-width: 1024px) 380px, 100vw"
                  card="plan"
                  actions={
                    <>
                      {book ? <BookingButton action={book} lang={lang} variant="quiet" /> : null}
                      {!book && restaurant ? (
                        <Link className={quiet} href={restaurant.href}>
                          {en ? "See the restaurant" : "Sjá staðinn"}
                        </Link>
                      ) : null}
                      {!book && restaurant?.action?.kind === "call" ? (
                        <a className={quiet} href={restaurant.action.href}>
                          {en ? "Call" : "Hringja"}
                        </a>
                      ) : null}
                      {event ? (
                        <a className={quiet} href={event.href} rel={event.external ? "noopener noreferrer" : undefined}>
                          {ticketLabel(event, lang)}
                        </a>
                      ) : null}
                      <Link className="inline-flex h-12 items-center px-1 text-sm font-semibold underline underline-offset-4" href={hrefFor(query, { swap: query.swap + 1 })}>
                        {en ? "Show another evening" : "Sýna annað kvöld"}
                      </Link>
                    </>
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
