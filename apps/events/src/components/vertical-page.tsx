import type { ReactNode } from "react";
import { EventGrid } from "@/components/cards/event-card";
import { DateStrip } from "@/components/date-strip";
import { DayList } from "@/components/day-list";
import { EventRail } from "@/components/event-rail";
import { FilterBar } from "@/components/filters";
import { Link } from "@/components/lang";
import { ButtonLink, Container, EmptyState, InkRule, SectionHeader } from "@/components/ui";
import { categoryDef, categoryLabel, onInkFor, textInk, type CategoryDef } from "@/lib/categories";
import { parsePageParams, toPageParams, type EventFilters } from "@/lib/filters";
import { formatCount, t, type Lang } from "@/lib/i18n";
import { groupWorks, longRunningKeys, workKey } from "@/lib/group-listings";
import { isoDay, startOfDay, type WhenKey } from "@/lib/time";
import { daysWithEvents, listByDay, listOngoing, searchEvents, type DayGroup } from "@/server/data/events";
import { listRegions, listVenues } from "@/server/data/places";
import { VenueTile } from "./tiles";
import { Rail } from "./ui";
import { say } from "@/lib/say";

/**
 * The curated category page shared by Tónlist, Uppistand, Fyrir börn, Sýningar, Næturlíf, Matur og
 * drykkur, Námskeið and Trúarlegt. Selecting the category in the bar lands here: a plakat title in
 * the category ink, the date strip, pill filters, the day-grouped programme, the ongoing rail and
 * the busiest venues of the category. Bíó, Íþróttir and Leikhús have their own pages.
 */
export async function VerticalPage({
  category,
  lang,
  searchParams,
  intro,
  children,
}: {
  category: CategoryDef;
  lang: Lang;
  searchParams: Record<string, string | string[] | undefined>;
  /** One line under the title. */
  intro: string;
  /** Extra sections above the programme. */
  children?: ReactNode;
}) {
  const s = t(lang);
  const now = new Date();
  const raw: Record<string, string | string[] | undefined> = { ...searchParams, flokkur: category.slug };
  if (raw.dagur === "today") raw.dagur = isoDay(startOfDay(now));
  const { filters, view } = parsePageParams(raw);
  const exhibitions = category.slug === "syningar";
  const kids = category.slug === "fjolskyldan";
  // Exhibitions are the point of their page, so Sýningar lists every kind; elsewhere ongoing items go to their rail.
  const f: EventFilters = { ...filters, kinds: exhibitions ? ["event", "exhibition", "programme", "film"] : filters.kinds, kids: kids ? undefined : filters.kids };
  const span = f.day || f.when === "ikvold" || f.when === "amorgun" ? 1 : f.when === "helgin" ? 4 : 14;
  const from = f.day ? new Date(`${f.day}T00:00:00Z`) : f.when === "amorgun" ? new Date(startOfDay(now).getTime() + 86_400_000) : startOfDay(now);
  const [windowResult, total, ongoing, available, regions, venues] = await Promise.all([
    listByDay(f, { from, days: span, perDay: f.day || span === 1 ? 200 : 16, now }),
    searchEvents({ ...f, sort: "dags", page: 1, limit: 1, day: undefined, when: undefined }, now).then((r) => r.total),
    exhibitions ? Promise.resolve([]) : listOngoing({ category: category.slug, region: f.region, free: f.free }, 10, now),
    daysWithEvents(f, 14, now),
    listRegions(lang, now),
    listVenues(now),
  ]);
  // The default view only looks 14 days ahead. If that window is empty, show the next dated events instead of an empty day.
  const later = !f.day && !f.when && windowResult.groups.length === 0 && total > 0;
  const dayResult = later ? await listByDay(f, { from: startOfDay(now), days: 400, perDay: 16, now }) : windowResult;
  // One slot per work on the page: a long run is under Stendur yfir, so it leaves the Í gangi rail too.
  const running = longRunningKeys(dayResult.groups);
  const ongoingRail = ongoing.filter((event) => !running.has(workKey(event.title)));
  const base = category.path;
  const href = (patch: Partial<EventFilters>) => {
    const p = toPageParams({ ...f, category: undefined, page: undefined, view, ...patch });
    const q = p.toString();
    return q ? `${base}?${q}` : base;
  };
  const hrefFor = (sel: { day?: string; when?: WhenKey }) => href({ day: sel.day, when: sel.when });
  const catVenues = venues.filter((v) => v.upcomingCount > 0).slice(0, 12);
  const label = categoryLabel(category, lang);

  return (
    <>
      <section className="border-b border-line" aria-labelledby="cat-title">
        <Container className="pt-5 sm:pt-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-sm sm:size-10" style={{ background: category.ink, color: onInkFor(category.slug) }}>
                <category.icon aria-hidden className="size-5 sm:size-6" strokeWidth={2} />
              </span>
              <h1 id="cat-title" className="plakat hyphens-auto text-[40px] leading-[42px] sm:text-[56px] sm:leading-[56px]" style={{ color: textInk(category.ink) }}>
                {label}
              </h1>
            </div>
            <p className="max-w-[60ch] text-base leading-6 text-ink-2 sm:text-[17px] sm:leading-6">{intro}</p>
          </div>
          <p className="eyebrow mt-2 text-ink-2">{s.vertical.count(total)}</p>
          <InkRule ink={category.ink} className="mt-4" />
          <DateStrip lang={lang} selectedDay={f.day} selectedWhen={f.when} hrefFor={hrefFor} available={available} now={now} className="mt-4 pb-5" />
        </Container>
      </section>
      <Container>
        <FilterBar filters={{ ...f, category: undefined }} basePath={base} regions={regions} view={view} hideKids={kids} className="mt-5" />
        {children}
        <section className="mt-10" aria-labelledby="dagskra">
          <h2 id="dagskra" className="sr-only">
            {s.vertical.onToday}
          </h2>
          {later && dayResult.groups.length ? <p className="mb-6 text-ink-2">{s.vertical.later}</p> : null}
          <LongRunning groups={dayResult.groups} lang={lang} now={now} />
          <DayList groups={withoutLongRunning(dayResult.groups)} lang={lang} ink={category.ink} now={now} emptyTitle={f.day || f.when || running.size ? undefined : s.dayList.noneSoon} dayHref={(day) => href({ day, when: undefined })} />
          {!f.day && !f.when ? (
            <div className="mt-10 flex justify-center">
              <ButtonLink variant="secondary" href={`/vidburdir?${toPageParams({ category: category.slug, when: "manudur", kinds: f.kinds }).toString()}`}>
                {s.seeAll}: {formatCount(total, lang)}
              </ButtonLink>
            </div>
          ) : null}
        </section>
        {ongoingRail.length ? <EventRail title={s.rails.ongoing} href={`/vidburdir?${toPageParams({ category: category.slug, kinds: ["exhibition", "programme"] }).toString()}`} events={ongoingRail} lang={lang} ink={category.ink} now={now} /> : null}
        {catVenues.length ? (
          <section aria-labelledby="cat-venues" className="mt-14">
            <SectionHeader id="cat-venues" title={s.vertical.venues} href="/stadir" linkLabel={s.seeAll} ink={category.ink} />
            <Rail label={s.vertical.venues}>
              {catVenues.map((v) => (
                <li key={v.id} className="w-[42%] shrink-0 sm:w-[200px]">
                  <VenueTile venue={v} lang={lang} sizes="(min-width: 640px) 200px, 42vw" heading="h3" />
                </li>
              ))}
            </Rail>
          </section>
        ) : null}
        {dayResult.groups.length === 0 && ongoingRail.length === 0 ? (
          <div className="mt-8">
            <EmptyState title={s.dayList.none}>
              <Link href={base} className="font-semibold underline underline-offset-4">
                {s.filters.clear}
              </Link>
            </EmptyState>
          </div>
        ) : null}
      </Container>
    </>
  );
}

function withoutLongRunning(groups: DayGroup[]): DayGroup[] {
  const running = longRunningKeys(groups);
  return groups
    .map((group) => {
      const items = group.items.filter((event) => !running.has(workKey(event.title)));
      return { ...group, items, total: items.length };
    })
    .filter((group) => group.items.length > 0);
}

/** A series or a run on many days (Tíbrá, VÍSUR SVANTES) is listed once here, not under every day. */
function LongRunning({ groups, lang, now }: { groups: DayGroup[]; lang: Lang; now: Date }) {
  const running = longRunningKeys(groups);
  const items = groupWorks(groups.flatMap((group) => group.items).filter((event) => running.has(workKey(event.title))));
  if (items.length === 0) return null;
  return (
    <section className="mb-12" aria-labelledby="stendur-yfir">
      <h2 id="stendur-yfir" className="plakat mb-4 text-2xl">{say(lang, "Stendur yfir", "Still on")}</h2>
      <EventGrid events={items} lang={lang} now={now} />
    </section>
  );
}

export { EventGrid, categoryDef };
