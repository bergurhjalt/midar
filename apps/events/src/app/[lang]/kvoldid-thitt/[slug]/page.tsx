import { ExternalLink as ExternalIcon } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GeneratedPoster } from "@/components/cards/generated-poster";
import { ImageCredit } from "@/components/cards/image-credit";
import { StoredImage } from "@/components/cards/stored-image";
import { PlanCalendarLink, PlanOpenBeacon, PlanShareButton, PlanSwapLink } from "@/components/evening-plan-client";
import { ExternalLink } from "@/components/external-link";
import { Link } from "@/components/lang";
import { Container, EmptyState, PageTitle, buttonClass } from "@/components/ui";
import {
  eveningPath,
  hoursLine,
  nextCandidate,
  swapHref,
  walkLine,
  type PlanPlace,
} from "@/lib/evening-plan";
import { formatPrice } from "@/lib/format";
import { eventTitle, localize, toLang, type Lang } from "@/lib/i18n";
import { pictureCredit, type Picture } from "@/lib/images";
import { alternates } from "@/lib/seo";
import { formatTime, formatWeekdayDate } from "@/lib/time";
import { loadEveningPlan } from "@/server/evening-plan";
import { listEventSlugs } from "@/server/data/events";
import { goneUrls } from "@/server/link-check";

export const dynamic = "force-static";
export const revalidate = 300;
export const dynamicParams = true;

type Props = { params: Promise<{ lang: string; slug: string }> };

/** Default plans for upcoming events. Query variants are rewritten to a dynamic page. */
export async function generateStaticParams() {
  if (!process.env.DATABASE_URL) return [];
  try {
    const rows = await listEventSlugs();
    return rows.map((row) => ({ slug: row.slug }));
  } catch {
    return [];
  }
}

const COPY = {
  is: {
    title: "Kvöldið þitt",
    sub: "Kvöldverður, viðburðurinn og eitthvað eftir á, raðað eftir tíma og gönguleið.",
    dinner: "Kvöldverður á undan",
    lunch: "Hádegisverður eða kaffi á undan",
    event: "Viðburðurinn",
    after: "Eftir á",
    swap: "Skipta",
    share: "Deila plani",
    calendar: "Setja í dagatal",
    copied: "Hlekkur afritaður",
    hoursUnknown: "Opnunartími ÓSTAÐFEST",
    endUnknown: "Áætluð lok ÓSTAÐFEST",
    noDinner: "Við fundum engan veitingastað með borðabókun í göngufæri. Sjá alla staði í nágrenninu.",
    noAfter: "Við fundum engan bar eða kaffihús í göngufæri sem er opið eftir viðburðinn. Sjá alla staði í nágrenninu.",
    timeUnknown: "Tími ÓSTAÐFEST",
    book: "Panta borð",
    atDineout: "hjá Dineout",
    atNoona: "hjá Noona",
    noPoint: "Staðsetning staðarins er ekki skráð, svo við getum ekki reiknað gönguleiðir.",
    fallback: "Einn staður í planinu er ekki lengur í boði, við settum annan í staðinn.",
    past: "Þessi sýning er liðin eða felld niður.",
    next: "Næsta sýning",
    allEvents: "Sjá dagskrá",
    nearby: "Matur og drykkur",
    tickets: "Miðar",
    suggested: "Tillaga: byrja kl. 19:00",
    noFixed: "Sýningin hefur engan fastan upphafstíma.",
    startLabel: "Byrja kl.",
    dayLabel: "Dagur",
    apply: "Sýna planið",
    dineout: "Skoða laus borð hjá Dineout",
    noona: "Skoða laus borð hjá Noona",
    missing: "Viðburður fannst ekki",
  },
  en: {
    title: "Your evening",
    sub: "Dinner, the event and something after, timed by start and walking distance.",
    dinner: "Dinner before",
    lunch: "Lunch or coffee before",
    event: "The event",
    after: "After",
    swap: "Swap",
    share: "Share plan",
    calendar: "Add to calendar",
    copied: "Link copied",
    hoursUnknown: "Opening hours UNCONFIRMED",
    endUnknown: "Estimated end UNCONFIRMED",
    noDinner: "We found no restaurant with table booking within walking distance. See all places nearby.",
    noAfter: "We found no bar or cafe within walking distance that is open after the event. See all places nearby.",
    timeUnknown: "Time UNCONFIRMED",
    book: "Book a table",
    atDineout: "on Dineout",
    atNoona: "on Noona",
    noPoint: "The venue location is not recorded, so we cannot work out walking distances.",
    fallback: "One place in this plan is no longer available, we put another one in.",
    past: "This showing is past or cancelled.",
    next: "Next showing",
    allEvents: "See what's on",
    nearby: "Food and drink",
    tickets: "Tickets",
    suggested: "Suggestion: start at 19:00",
    noFixed: "This exhibition has no fixed start time.",
    startLabel: "Start at",
    dayLabel: "Day",
    apply: "Show the plan",
    dineout: "Check table availability on Dineout",
    noona: "Check table availability on Noona",
    missing: "Event not found",
  },
} as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const loaded = await loadEveningPlan(slug, {});
  if (loaded.plan.kind === "missing") return { title: COPY[lang].missing, robots: { index: false, follow: true } };
  const titleName = lang === "en" ? loaded.titleEn ?? loaded.title : loaded.title;
  const title = lang === "en" ? `${titleName}: your evening, dinner, event and after` : `${titleName}: kvöldið þitt, matur, viðburður og eftir á`;
  return {
    title,
    description: COPY[lang].sub,
    alternates: alternates(`/kvoldid-thitt/${slug}`, lang),
    robots: { index: false, follow: true },
    openGraph: { title, description: COPY[lang].sub, url: localize(`/kvoldid-thitt/${slug}`, lang) },
  };
}

function providerLine(place: PlanPlace, lang: Lang): string | null {
  const href = place.action?.href ?? "";
  if (href.includes("dineout.is")) return COPY[lang].atDineout;
  if (href.includes("noona.is")) return COPY[lang].atNoona;
  return null;
}

function StepCard({
  time,
  kicker,
  name,
  range,
  walk,
  hours,
  picture,
  credit,
  lang,
  actionHref,
  actionLabel,
  provider,
  book,
  swapHrefValue,
  subject,
}: {
  time: string;
  kicker: string;
  name: string;
  range: string | null;
  walk: string | null;
  hours: string | null;
  picture: Picture | null;
  credit: string | null;
  lang: Lang;
  actionHref: string | null;
  actionLabel: string | null;
  provider?: string | null;
  book?: boolean;
  swapHrefValue: string | null;
  subject: string;
}) {
  return (
    <li className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3">
      <p className="pt-3 font-serif text-lg italic tabular-nums text-ink">{time}</p>
      <article className="overflow-hidden rounded-sm border border-line bg-paper-2">
        <div className="relative aspect-[16/9] w-full bg-paper-3">
          {picture ? <StoredImage picture={picture} sizes="(min-width: 768px) 640px, 100vw" targetWidth={640} alt="" /> : <GeneratedPoster title={name} category={null} lang={lang} size="hero" />}
          {picture && credit ? <ImageCredit text={credit} lang={lang} /> : null}
        </div>
        <div className="flex flex-col gap-2 p-4">
          <p className="text-sm font-semibold text-ink-2">{kicker}</p>
          <h2 className="display text-xl">{name}</h2>
          {range ? <p className="font-serif italic text-ink">{range}</p> : null}
          {walk ? <p>{walk}</p> : null}
          {hours ? <p>{hours}</p> : null}
          <div className="mt-1 flex flex-col gap-2">
            {actionHref && actionLabel ? (
              <ExternalLink href={actionHref} lang={lang} className={buttonClass(book ? "primary" : "secondary", "lg", "min-h-12 w-full scroll-mb-[calc(9rem+env(safe-area-inset-bottom))]")}>
                {actionLabel}
                <ExternalIcon aria-hidden className="size-4 opacity-70" />
              </ExternalLink>
            ) : null}
            {book && provider ? <p className="text-center text-xs text-ink-2">{provider}</p> : null}
            {swapHrefValue ? <PlanSwapLink href={swapHrefValue} subject={subject} label={COPY[lang].swap} /> : null}
          </div>
        </div>
      </article>
    </li>
  );
}

export default async function EveningPlanPage({ params }: Props) {
  const { slug, lang } = await params;
  return <EveningPlanView slug={slug} lang={lang} raw={{}} />;
}

export async function EveningPlanView({ slug, lang: l, raw }: { slug: string; lang: string; raw: Record<string, string | string[] | undefined> }) {
  const lang = toLang(l);
  const c = COPY[lang];
  const loaded = await loadEveningPlan(slug, raw);
  if (loaded.plan.kind === "missing") notFound();
  const deadSites = await goneUrls("website");
  const liveHref = (href: string | null | undefined) => (href && !deadSites.has(href) ? href : null);

  if (loaded.plan.kind === "past") {
    const next = loaded.plan.nextStart;
    return (
      <Container>
        <PageTitle>{c.title}</PageTitle>
        <EmptyState title={c.past}>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {next ? (
              <Link href={eveningPath(slug, { syning: next.toISOString() })} className={buttonClass("primary", "md")}>
                {c.next}
              </Link>
            ) : null}
            <Link href="/vidburdir" className={buttonClass("secondary", "md")}>
              {c.allEvents}
            </Link>
          </div>
        </EmptyState>
      </Container>
    );
  }

  const plan = loaded.plan;
  const title = eventTitle({ title: plan.event.title, titleEn: loaded.titleEn && loaded.titleEn !== plan.event.title ? loaded.titleEn : null }, lang);
  const query = loaded.query;
  const dinnerNext = plan.dinner ? nextCandidate(plan.dinnerPool, plan.dinner.id) : null;
  const afterNext = plan.after ? nextCandidate(plan.afterPool, plan.after.id) : null;
  const dinnerSwap = dinnerNext && plan.dinner && dinnerNext.id !== plan.dinner.id ? localize(swapHref(slug, query, dinnerNext.id, plan.after?.id ?? query.eftir), lang) : null;
  const afterSwap = afterNext && plan.after && afterNext.id !== plan.after.id ? localize(swapHref(slug, query, plan.dinner?.id ?? query.matur, afterNext.id), lang) : null;
  const calendarQuery = new URLSearchParams();
  if (query.syning) calendarQuery.set("syning", query.syning);
  if (query.dagur) calendarQuery.set("dagur", query.dagur);
  if (query.byrjar) calendarQuery.set("byrjar", query.byrjar);
  if (plan.dinner) calendarQuery.set("matur", plan.dinner.id);
  if (plan.after) calendarQuery.set("eftir", plan.after.id);
  if (lang === "en") calendarQuery.set("lang", "en");
  const calendarHref = `/dagatal/kvoldid-thitt/${slug}.ics${calendarQuery.toString() ? `?${calendarQuery}` : ""}`;
  const price = formatPrice(plan.showing.occurrence.priceMin ?? plan.event.priceMin, plan.showing.occurrence.priceMax ?? plan.event.priceMax, false, lang);
  const ticket = plan.showing.occurrence.ticketUrl ?? plan.event.ticketUrl;
  const eventPicture = plan.event.picture;
  const fallbackNote = plan.dinnerFallback || plan.afterFallback;

  return (
    <Container className="pb-[calc(9rem+env(safe-area-inset-bottom))] md:pb-8">
      <PlanOpenBeacon subject={slug} />
      <PageTitle sub={c.sub}>{c.title}</PageTitle>
      <p className="text-ink-2">
        {title}
        {" · "}
        {formatWeekdayDate(plan.showing.start, lang)}
      </p>
      {plan.showing.allDay ? (
        <form className="mt-4 flex flex-wrap items-end gap-3" method="get">
          <p className="w-full text-ink-2">{c.noFixed}</p>
          {plan.showing.timeUnconfirmed ? <p className="w-full font-semibold">{c.timeUnknown}</p> : null}
          {plan.showing.suggestedStart ? <p className="w-full font-semibold">{lang === "en" ? `Suggestion: start at ${plan.showing.start.toISOString().slice(11, 16)}` : `Tillaga: byrja kl. ${plan.showing.start.toISOString().slice(11, 16)}`}</p> : null}
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {c.dayLabel}
            <input className="min-h-12 rounded-sm border border-line-strong bg-paper-2 px-3" type="text" name="dagur" inputMode="numeric" placeholder="21.12.2026" defaultValue={plan.showing.start.toISOString().slice(0, 10).split("-").reverse().join(".")} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {c.startLabel}
            <input className="min-h-12 rounded-sm border border-line-strong bg-paper-2 px-3" type="time" name="byrjar" defaultValue={plan.showing.start.toISOString().slice(11, 16)} />
          </label>
          {query.syning ? <input type="hidden" name="syning" value={query.syning} /> : null}
          <button type="submit" className={buttonClass("secondary", "md")}>
            {c.apply}
          </button>
        </form>
      ) : null}
      {fallbackNote ? (
        <p role="status" className="mt-4 rounded-sm bg-paper-3 p-4 font-semibold">
          {c.fallback}
        </p>
      ) : null}
      {plan.noVenuePoint ? <p className="mt-4">{c.noPoint}</p> : null}

      <ol className="mt-8 flex flex-col gap-6">
        {plan.dinner && plan.dinnerStart && plan.dinnerEnd ? (
          <StepCard
            time={formatTime(plan.dinnerStart, lang)}
            kicker={plan.beforeKind === "lunch" ? c.lunch : c.dinner}
            name={plan.dinner.name}
            range={`${formatTime(plan.dinnerStart, lang)} ${lang === "en" ? "to" : "til"} ${formatTime(plan.dinnerEnd, lang)}`}
            walk={walkLine(plan.dinnerWalk, lang)}
            hours={hoursLine(plan.dinner, lang, plan.dinnerStart)}
            picture={plan.dinner.picture}
            credit={plan.dinner.pictureCredit}
            lang={lang}
            actionHref={plan.dinner.action?.kind === "book" ? plan.dinner.action.href : null}
            actionLabel={plan.dinner.action?.kind === "book" ? c.book : null}
            provider={providerLine(plan.dinner, lang)}
            book
            swapHrefValue={dinnerSwap}
            subject={slug}
          />
        ) : !plan.noVenuePoint ? (
          <li>
            <p>
              {c.noDinner}{" "}
              <Link href="/matur-og-drykkur" className="inline-flex min-h-12 items-center font-semibold underline underline-offset-4">
                {c.nearby}
              </Link>
            </p>
          </li>
        ) : null}

        <StepCard
          time={plan.showing.timeUnconfirmed ? "—" : formatTime(plan.showing.start, lang)}
          kicker={c.event}
          name={title}
          range={plan.showing.timeUnconfirmed ? c.timeUnknown : `${formatTime(plan.showing.start, lang)}${plan.eventEnd ? ` ${lang === "en" ? "to" : "til"} ${formatTime(plan.eventEnd, lang)}` : ""}${plan.eventEndEstimated ? ` · ${c.endUnknown}` : ""}`}
          walk={null}
          hours={[plan.event.venueName, price].filter(Boolean).join(" · ") || null}
          picture={eventPicture}
          credit={eventPicture ? pictureCredit(eventPicture) : null}
          lang={lang}
          actionHref={ticket}
          actionLabel={ticket ? c.tickets : null}
          swapHrefValue={null}
          subject={slug}
        />

        {plan.after && plan.afterStart && plan.afterEnd ? (
          <StepCard
            time={formatTime(plan.afterStart, lang)}
            kicker={c.after}
            name={plan.after.name}
            range={`${formatTime(plan.afterStart, lang)} ${lang === "en" ? "to" : "til"} ${formatTime(plan.afterEnd, lang)}`}
            walk={walkLine(plan.afterWalk, lang)}
            hours={hoursLine(plan.after, lang, plan.afterStart)}
            picture={plan.after.picture}
            credit={plan.after.pictureCredit}
            lang={lang}
            actionHref={plan.after.action?.kind === "book" ? plan.after.action.href : liveHref(plan.after.action?.href ?? plan.after.href)}
            actionLabel={plan.after.action?.kind === "book" ? c.book : plan.after.action || plan.after.href ? (lang === "en" ? "Website" : "Vefsíða") : null}
            provider={plan.after.action?.kind === "book" ? providerLine(plan.after, lang) : null}
            book={plan.after.action?.kind === "book"}
            swapHrefValue={afterSwap}
            subject={slug}
          />
        ) : !plan.noVenuePoint ? (
          <li>
            <p>
              {c.noAfter}{" "}
              <Link href="/matur-og-drykkur" className="inline-flex min-h-12 items-center font-semibold underline underline-offset-4">
                {c.nearby}
              </Link>
            </p>
          </li>
        ) : null}
      </ol>

      <div className="mt-8 hidden flex-wrap gap-2 md:flex">
        <PlanShareButton title={c.title} text={title} subject={slug} label={c.share} copiedLabel={c.copied} />
        <PlanCalendarLink href={calendarHref} subject={slug} label={c.calendar} />
      </div>
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-paper/95 px-4 py-2 backdrop-blur-md md:hidden" data-plan-bar>
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-2">
          <PlanShareButton title={c.title} text={title} subject={slug} label={c.share} copiedLabel={c.copied} />
          <PlanCalendarLink href={calendarHref} subject={slug} label={c.calendar} />
        </div>
      </div>
    </Container>
  );
}
