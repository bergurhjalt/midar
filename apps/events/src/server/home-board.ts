import "server-only";
import { unstable_cache } from "next/cache";
import type { EventFilters } from "@/lib/filters";
import type { Lang } from "@/lib/i18n";
import { loadEveningPlans } from "@/server/date-plan";
import { listEvents, listTonight, type EventSummary } from "@/server/data/events";
import { listRegions } from "@/server/data/places";
import type { EveningPlan } from "@/lib/date-plan";

const RAIL_POOL = 36;
/** Matches the home page revalidate window. Tonight's list can be this stale. */
const BUCKET_MS = 300_000;

export type HomeBoardData = {
  rawToday: EventSummary[];
  regions: { slug: string; name: string; count: number }[];
  rawTonight: EventSummary[];
  rawTomorrow: EventSummary[];
  rawWeekend: EventSummary[];
  rawMusic: EventSummary[];
  rawFilms: EventSummary[];
  rawKids: EventSummary[];
  rawTheatre: EventSummary[];
  rawComedy: EventSummary[];
  plansTonight: EveningPlan[];
  plansWeekend: EveningPlan[];
};

type SharedFilters = Pick<EventFilters, "q" | "region" | "city" | "postal" | "price" | "kids" | "age" | "accessible">;

function asDate(value: Date | string | null): Date | null {
  if (value == null) return null;
  return value instanceof Date ? value : new Date(value);
}

/** unstable_cache stores JSON, so Date fields come back as strings. */
function reviveEvent(event: EventSummary): EventSummary {
  return {
    ...event,
    nextStart: asDate(event.nextStart)!,
    starts: event.starts.map((start) => asDate(start)!),
    onSaleAt: asDate(event.onSaleAt),
    latestOnSaleAt: asDate(event.latestOnSaleAt),
  };
}

function reviveBoard(data: HomeBoardData): HomeBoardData {
  const revive = (list: EventSummary[]) => list.map(reviveEvent);
  return {
    ...data,
    rawToday: revive(data.rawToday),
    rawTonight: revive(data.rawTonight),
    rawTomorrow: revive(data.rawTomorrow),
    rawWeekend: revive(data.rawWeekend),
    rawMusic: revive(data.rawMusic),
    rawFilms: revive(data.rawFilms),
    rawKids: revive(data.rawKids),
    rawTheatre: revive(data.rawTheatre),
    rawComedy: revive(data.rawComedy),
  };
}

async function loadHomeBoard(lang: Lang, shared: SharedFilters, dinner: boolean, area: string, nowIso: string): Promise<HomeBoardData> {
  const now = new Date(nowIso);
  const [rawToday, regions, rawTonight, rawTomorrow, rawWeekend, rawMusic, rawFilms, rawKids, rawTheatre, rawComedy, plansTonight, plansWeekend] = await Promise.all([
    dinner ? Promise.resolve([] as EventSummary[]) : listEvents({ ...shared, when: "idag", sort: "mikilvaegt" }, 24, undefined, now),
    listRegions(lang, now),
    dinner ? Promise.resolve([] as EventSummary[]) : listTonight({ ...shared, sort: "dags" }, now, 24),
    dinner ? Promise.resolve([] as EventSummary[]) : listEvents({ ...shared, when: "amorgun", sort: "mikilvaegt" }, 8, undefined, now),
    dinner ? Promise.resolve([] as EventSummary[]) : listEvents({ ...shared, when: "helgin", sort: "mikilvaegt" }, 24, undefined, now),
    dinner ? Promise.resolve([] as EventSummary[]) : listEvents({ category: "tonlist", when: "vikan", sort: "mikilvaegt" }, RAIL_POOL, undefined, now),
    dinner ? Promise.resolve([] as EventSummary[]) : listEvents({ kinds: ["film"], when: "vikan", sort: "mikilvaegt" }, RAIL_POOL, undefined, now),
    dinner ? Promise.resolve([] as EventSummary[]) : listEvents({ kids: true, when: "vikan", sort: "mikilvaegt" }, RAIL_POOL, undefined, now),
    dinner ? Promise.resolve([] as EventSummary[]) : listEvents({ category: "leikhus", when: "vikan", sort: "mikilvaegt" }, RAIL_POOL, undefined, now),
    dinner ? Promise.resolve([] as EventSummary[]) : listEvents({ category: "uppistand", when: "vikan", sort: "mikilvaegt" }, RAIL_POOL, undefined, now),
    loadEveningPlans({ when: "ikvold", day: null, vibe: "allt", area, budget: "skiptir-ekki", idea: null, swap: 0 }, now),
    loadEveningPlans({ when: "helgin", day: null, vibe: "allt", area, budget: "skiptir-ekki", idea: null, swap: 0 }, now),
  ]);
  return { rawToday, regions, rawTonight, rawTomorrow, rawWeekend, rawMusic, rawFilms, rawKids, rawTheatre, rawComedy, plansTonight, plansWeekend };
}

const cachedHomeBoard = unstable_cache(loadHomeBoard, ["home-board-v1"], { revalidate: 300 });

/**
 * Home listings for one filter set. A frozen clock (`?nu=`) skips the cache so a test time stays exact.
 * Otherwise the clock is bucketed to five minutes, the same window as the page revalidate.
 */
export async function loadHomeBoardData(opts: {
  lang: Lang;
  shared: SharedFilters;
  dinner: boolean;
  area: string;
  now: Date;
  frozenClock: boolean;
}): Promise<HomeBoardData> {
  if (opts.frozenClock) return loadHomeBoard(opts.lang, opts.shared, opts.dinner, opts.area, opts.now.toISOString());
  const bucket = new Date(Math.floor(opts.now.getTime() / BUCKET_MS) * BUCKET_MS).toISOString();
  return reviveBoard(await cachedHomeBoard(opts.lang, opts.shared, opts.dinner, opts.area, bucket));
}
