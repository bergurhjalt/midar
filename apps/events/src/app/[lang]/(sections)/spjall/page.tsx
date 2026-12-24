import type { Metadata } from "next";
import { Link } from "@/components/lang";
import { Container, PageTitle } from "@/components/ui";
import { conciergeCopy, planFromMessage, type ConciergePick } from "@/lib/concierge";
import { eventTitle, localize, toLang, type Lang } from "@/lib/i18n";
import { formatKr, formatPrice } from "@/lib/format";
import { alternates, openGraph } from "@/lib/seo";
import { formatWhen } from "@/lib/time";
import { getEventBySlug, searchEvents } from "@/server/data/events";
import { writeConciergeIntro } from "@/server/concierge-llm";
import { arvoConciergeEnabled, searchArvo } from "@/server/partners/arvo";
import { BookingButton } from "@/components/booking-button";
import { bookingAction } from "@/lib/booking";
import { parseDateQuery } from "@/lib/date-plan";
import { loadEveningPlans } from "@/server/date-plan";
import { hasBookingLink } from "@/lib/date-plan";
import { restaurantSnapshot } from "@/lib/restaurants";
import { slugForRestaurant } from "@/lib/restaurant-slug";
import { cuisineLabel } from "@/lib/restaurants";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ q?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  const copy = conciergeCopy(lang);
  return { title: lang === "en" ? "Plan an evening on miðar: ask about an event" : "Skipuleggja kvöld á miðar: spurðu um viðburði", description: copy.intro, alternates: alternates("/spjall", lang), openGraph: openGraph({ path: "/spjall", lang }) };
}

function arvoEnabled() {
  return arvoConciergeEnabled();
}

async function picksFor(message: string, lang: Lang): Promise<ConciergePick[]> {
  const plan = planFromMessage(message);
  if (plan.dinner) return [];
  const result = await searchEvents(plan.filters);
  const picks: ConciergePick[] = [];
  for (const item of result.items.slice(0, 4)) {
    const detail = await getEventBySlug(item.slug);
    const occurrence = detail?.occurrences[0];
    const ticket = occurrence?.ticketUrl ?? detail?.event.url ?? null;
    picks.push({
      title: eventTitle(item, lang),
      when: formatWhen(item.nextStart, new Date(), lang, item.allDay),
      place: [item.venueName, item.venueCity].filter(Boolean).join(", ") || null,
      price: item.priceMin != null && item.priceMin > 0 ? formatPrice(item.priceMin, item.priceMax, false, lang) : null,
      href: ticket ?? localize(`/vidburdir/${item.slug}`, lang),
      external: Boolean(ticket),
    });
  }
  return picks;
}

export default async function ConciergePage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const copy = conciergeCopy(lang);
  const q = ((await searchParams).q ?? "").trim();
  const plan = q ? planFromMessage(q) : null;
  const picks = q && plan && !plan.dinner ? await picksFor(q, lang) : [];
  const tonight = !q ? (await picksFor(lang === "en" ? "tonight" : "í kvöld", lang)).slice(0, 3) : [];
  const intro = q && picks.length ? await writeConciergeIntro(q, picks, lang) : null;
  const arvo = q && plan?.dinner && arvoEnabled() ? await searchArvo({ query: "veitingastaður", limit: 5 }).catch(() => []) : [];
  const dinnerPlaces = plan?.dinner
    ? restaurantSnapshot.places
        .filter((place) => hasBookingLink(place))
        .filter((place) => !plan.intent.city || place.city === plan.intent.city || place.postcode === "101")
        .slice(0, 6)
    : [];
  const wantsPlan = Boolean(q && (plan?.dinner || /date|hugmynd|kvöld/i.test(q)));
  const eveningPlans = wantsPlan ? await loadEveningPlans(parseDateQuery({ hvenaer: plan?.filters.when === "helgin" ? "helgin" : "ikvold", vibe: plan?.dinner ? "matur" : "romantiskt" })) : [];

  return (
    <Container className="max-w-2xl">
      <PageTitle>{copy.title}</PageTitle>
      <p className="mt-3 text-ink-2">{copy.intro}</p>
      <nav aria-label={lang === "en" ? "Common questions" : "Algengar spurningar"} className="mt-4 flex flex-wrap gap-2">
        {[
          lang === "en" ? "What is on tonight" : "Hvað er í gangi í kvöld",
          lang === "en" ? "Concerts this weekend" : "Tónleikar um helgina",
          lang === "en" ? "Cinema for kids" : "Bíó fyrir börn",
          lang === "en" ? "A table for two downtown" : "Borð fyrir tvo í miðbænum",
        ].map((phrase) => (
          <Link key={phrase} href={`/spjall?q=${encodeURIComponent(phrase)}`} className="inline-flex h-12 items-center rounded-sm border border-line-strong px-3 text-sm font-semibold">
            {phrase}
          </Link>
        ))}
      </nav>
      <form className="mt-6" action={localize("/spjall", lang)} method="get">
        <label className="block text-sm font-semibold" htmlFor="q">
          {copy.label}
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input id="q" name="q" defaultValue={q} placeholder={copy.placeholder} className="min-h-12 h-12 min-w-0 flex-1 rounded-sm border border-line-strong bg-paper px-3 text-base placeholder:text-ink-3" />
          <button type="submit" className="h-12 rounded-sm bg-ink px-5 font-semibold text-paper">
            {copy.submit}
          </button>
        </div>
      </form>

      {eveningPlans.length ? (
        <section className="mt-8">
          <p>{lang === "en" ? "Evening plans from published listings." : "Kvöldáætlanir úr birtum færslum."}</p>
          <ol className="mt-4 grid gap-3">
            {eveningPlans.map((item) => (
              <li key={item.id} className="border border-line p-4">
                {item.steps.map((step) => (
                  <p key={step.kind + step.title} className="mt-1">
                    {step.title}
                    {step.action ? (
                      <>
                        {" "}
                        <BookingButton action={step.action} lang={lang} />
                      </>
                    ) : null}
                  </p>
                ))}
              </li>
            ))}
          </ol>
          <Link className="mt-3 inline-flex h-12 items-center font-semibold underline" href="/hugmyndir">
            {lang === "en" ? "Change the plan" : "Breyta áætluninni"}
          </Link>
        </section>
      ) : null}

      {plan?.dinner ? (
        <section className="mt-8">
          <p>{copy.dinner}</p>
          {dinnerPlaces.length ? (
            <ul className="mt-4 space-y-3">
              {dinnerPlaces.map((place) => {
                const slug = slugForRestaurant(place);
                const action = bookingAction(place);
                return (
                  <li key={place.website} className="border border-line p-4">
                    <p className="font-semibold">{place.name}</p>
                    <p className="text-sm text-ink-2">{[place.city, place.cuisine ? cuisineLabel(place.cuisine, lang) : null].filter(Boolean).join(" · ")}</p>
                    {action?.kind === "book" ? <div className="mt-2"><BookingButton action={action} lang={lang} /></div> : null}
                    {slug ? <Link className="mt-1 inline-flex h-12 items-center font-semibold underline" href={`/matur-og-drykkur/${slug}`}>{lang === "en" ? "Restaurant page" : "Síða staðarins"}</Link> : null}
                  </li>
                );
              })}
            </ul>
          ) : null}
          {arvo.length ? (
            <ul className="mt-4 space-y-3">
              <li className="text-sm text-ink-2">{copy.staging}</li>
              {arvo.map((vendor) => (
                <li key={vendor.key} className="border border-line p-4">
                  <p className="font-semibold">{vendor.name}</p>
                  {vendor.town ? <p className="text-sm text-ink-2">{vendor.town}</p> : null}
                  {vendor.priceFrom ? <p className="text-sm">{formatKr(vendor.priceFrom, lang)}</p> : null}
                  {vendor.profileUrl ? (
                    <a className="mt-2 inline-flex h-12 items-center font-semibold underline" href={vendor.profileUrl} rel="noopener noreferrer">
                      {copy.open}
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {q && plan && !plan.dinner ? (
        <section className="mt-8" aria-live="polite">
          {intro ? <p className="mb-4">{intro}</p> : null}
          {picks.length === 0 ? <p>{copy.empty}</p> : null}
          <ul className="space-y-3">
            {picks.map((pick) => (
              <li key={pick.href + pick.title} className="border border-line p-4">
                <p className="font-semibold">{pick.title}</p>
                <p className="text-sm text-ink-2">
                  {pick.when}
                  {pick.place ? ` · ${pick.place}` : ""}
                  {pick.price ? ` · ${pick.price}` : ""}
                </p>
                {pick.external ? (
                  <a className="mt-2 inline-flex h-12 items-center font-semibold underline" href={pick.href} rel="noopener noreferrer">
                    {copy.buy}
                  </a>
                ) : (
                  <Link className="mt-2 inline-flex h-12 items-center font-semibold underline" href={pick.href}>
                    {copy.open}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {tonight.length ? (
        <section className="mt-8" aria-labelledby="i-kvold">
          <h2 id="i-kvold" className="text-lg font-semibold">{lang === "en" ? "Tonight" : "Í kvöld"}</h2>
          <ul className="mt-3 space-y-3">
            {tonight.map((pick) => (
              <li key={pick.href + pick.title} className="border border-line p-4">
                <p className="font-semibold">{pick.title}</p>
                <p className="text-sm text-ink-2">
                  {pick.when}
                  {pick.place ? ` · ${pick.place}` : ""}
                </p>
                <Link className="mt-2 inline-flex h-12 items-center font-semibold underline" href={pick.external ? pick.href : pick.href}>
                  {pick.external ? copy.buy : copy.open}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </Container>
  );
}
