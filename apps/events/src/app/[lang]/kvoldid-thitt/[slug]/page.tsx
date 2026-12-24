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

export const revalidate = 300;

type Props = { params: Promise<{ lang: string; slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const COPY = {
  is: {
    title: "Kvöldið þitt",
    sub: "Kvöldverður, viðburðurinn og eitthvað eftir á, raðað eftir tíma og gönguleið.",
    dinner: "Kvöldverður á undan",
    event: "Viðburðurinn",
    after: "Eftir á",
    swap: "Skipta",
    share: "Deila plani",
    calendar: "Setja í dagatal",
    copied: "Hlekkur afritaður",
    hoursUnknown: "Opnunartími ÓSTAÐFEST",
    endUnknown: "Áætluð lok ÓSTAÐFEST",
    noDinner: "Við fundum engan veitingastað með borðabókun í göngufæri. Sjá alla staði í nágrenninu.",
    noAfter: "Við fundum engan bar eða kaffihús með skráðan opnunartíma í göngufæri. Sjá alla staði í nágrenninu.",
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
    event: "The event",
    after: "After",
    swap: "Swap",
    share: "Share plan",
    calendar: "Add to calendar",
    copied: "Link copied",
    hoursUnknown: "Opening hours UNCONFIRMED",
    endUnknown: "Estimated end UNCONFIRMED",
    noDinner: "We found no restaurant with table booking within walking distance. See all places nearby.",
    noAfter: "We found no bar or cafe with listed opening hours within walking distance. See all places nearby.",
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
  const title = lang === "en" ? `${titleName}: your evening, dinner, event and after · miðar` : `${titleName}: kvöldið þitt, matur, viðburður og eftir á · miðar`;
  return {
    title,
    description: COPY[lang].sub,
    alternates: alternates(`/kvoldid-thitt/${slug}`, lang),
    robots: { index: false, follow: true },
    openGraph: { title, description: COPY[lang].sub, url: localize(`/kvoldid-thitt/${slug}`, lang) },
  };
}

function bookLabel(place: PlanPlace, lang: Lang): string | null {
  const action = place.action;
  if (!action || action.kind !== "book") return action ? (lang === "en" ? action.labelEn : action.labelIs) : null;
  if (action.labelIs.includes("Dineout")) return COPY[lang].dineout;
  if (action.labelIs.includes("Noona")) return COPY[lang].noona;
  return lang === "en" ? action.labelEn : action.labelIs;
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
  swapHrefValue: string | null;
  subject: string;
}) {
  return (
    <li className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3">
      <p className="pt-3 font-serif text-lg italic tabular-nums text-ink">{time}</p>
      <article className="overflow-hidden rounded-sm border border-line bg-paper-2">
        <div className="relative aspect-[16/9] bg-paper-3">
          {picture ? <StoredImage picture={picture} sizes="(min-width: 768px) 640px, 100vw" targetWidth={640} alt="" /> : <GeneratedPoster title={name} category={null} lang={lang} />}
          {picture && credit ? <ImageCredit text={credit} lang={lang} /> : null}
        </div>
        <div className="flex flex-col gap-2 p-4">
          <p className="text-sm font-semibold text-ink-2">{kicker}</p>
          <h2 className="display text-xl">{name}</h2>
          {range ? <p className="font-serif italic text-ink">{range}</p> : null}
          {walk ? <p>{walk}</p> : null}
          {hours ? <p>{hours}</p> : null}
          <div className="mt-1 flex flex-wrap gap-2">
            {actionHref && actionLabel ? (
              <ExternalLink href={actionHref} lang={lang} className={buttonClass("primary", "md")}>
                {actionLabel}
                <ExternalIcon aria-hidden className="size-4 opacity-70" />
              </ExternalLink>
            ) : null}
            {swapHrefValue ? <PlanSwapLink href={swapHrefValue} subject={subject} label={COPY[lang].swap} /> : null}
          </div>
        </div>
      </article>
    </li>
  );
}

export default async function EveningPlanPage({ params, searchParams }: Props) {
  const { slug, lang: l } = await params;
  const lang = toLang(l);
  const c = COPY[lang];
  const raw = await searchParams;
  const loaded = await loadEveningPlan(slug, raw);
  if (loaded.plan.kind === "missing") notFound();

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
    <Container className="pb-44">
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
          {plan.showing.suggestedStart ? <p className="w-full font-semibold">{c.suggested}</p> : null}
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
            kicker={c.dinner}
            name={plan.dinner.name}
            range={`${formatTime(plan.dinnerStart, lang)} ${lang === "en" ? "to" : "til"} ${formatTime(plan.dinnerEnd, lang)}`}
            walk={walkLine(plan.dinnerWalk, lang)}
            hours={hoursLine(plan.dinner, lang, plan.dinnerStart)}
            picture={plan.dinner.picture}
            credit={plan.dinner.pictureCredit}
            lang={lang}
            actionHref={plan.dinner.action?.href ?? null}
            actionLabel={bookLabel(plan.dinner, lang)}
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
          time={formatTime(plan.showing.start, lang)}
          kicker={c.event}
          name={title}
          range={`${formatTime(plan.showing.start, lang)}${plan.eventEnd ? ` ${lang === "en" ? "to" : "til"} ${formatTime(plan.eventEnd, lang)}` : ""}${plan.eventEndEstimated ? ` · ${c.endUnknown}` : ""}`}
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
            actionHref={plan.after.action?.href ?? plan.after.href}
            actionLabel={plan.after.action ? bookLabel(plan.after, lang) ?? (lang === "en" ? "Website" : "Vefsíða") : plan.after.href ? (lang === "en" ? "Website" : "Vefsíða") : null}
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
      <div aria-hidden className="h-20 md:hidden" />
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-paper/95 px-4 py-2 backdrop-blur-md md:hidden">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-2">
          <PlanShareButton title={c.title} text={title} subject={slug} label={c.share} copiedLabel={c.copied} />
          <PlanCalendarLink href={calendarHref} subject={slug} label={c.calendar} />
        </div>
      </div>
    </Container>
  );
}
