import { Ticket } from "lucide-react";
import type { Metadata } from "next";
import { StoredImage } from "@/components/cards/stored-image";
import { Link } from "@/components/lang";
import { Chip, Container, EmptyState, InkRule } from "@/components/ui";
import { categoryDef } from "@/lib/categories";
import { formatScore, scoreLabel } from "@/lib/format";
import { t, toLang, type Lang } from "@/lib/i18n";
import type { Picture } from "@/lib/images";
import { splitLeagues } from "@/lib/leagues";
import { alternates, openGraph } from "@/lib/seo";
import { formatTime, formatWeekdayDate, parseDay } from "@/lib/time";
import { listCompetitions, listFixtures, listResults, listSports, type MatchRow } from "@/server/data/matches";

export const revalidate = 300;

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const sports = categoryDef("ithrottir")!;
const SPORT_ORDER = ["football", "handball", "basketball"];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return {
    title: lang === "en" ? "Sports: football, handball and basketball fixtures" : "Íþróttir: næstu leikir og úrslit eftir deildum",
    description: lang === "en"
      ? "Fixtures and results in football, handball and basketball, by league. Kick-off times and venues as the leagues publish them."
      : "Leikir og úrslit í fótbolta, handbolta og körfubolta, eftir deildum. Leiktímar og staðir eins og deildirnar birta þá. Veldu grein eða deild.",
    alternates: alternates("/ithrottir", lang),
    openGraph: openGraph({ path: "/ithrottir", lang }),
  };
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function Crest({ picture, name }: { picture: Picture | null; name: string }) {
  if (!picture) {
    return (
      <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full border border-line-strong bg-paper-3 font-display text-sm font-extrabold text-ink-2">
        {name.replace(/[^A-ZÁÐÉÍÓÚÝÞÆÖ]/g, "").slice(0, 2) || name.slice(0, 2).toUpperCase()}
      </span>
    );
  }
  return (
    <span className="size-12 shrink-0 overflow-hidden rounded-full bg-white/90 p-1">
      <StoredImage picture={picture} sizes="48px" targetWidth={160} className="object-contain" style={{ background: "transparent" }} />
    </span>
  );
}

/** One fixture or result row: crests and names on each side, kick-off or score in the middle. */
function MatchLine({ m, lang, result }: { m: MatchRow; lang: Lang; result: boolean }) {
  const s = t(lang).sports;
  return (
    <li className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-sm border border-line bg-paper-2 px-3 py-3 sm:gap-4 sm:px-4">
      <div className="flex min-w-0 items-center justify-end gap-2 text-right">
        <span lang="is" className="min-w-0 hyphens-auto break-words text-sm font-semibold leading-[18px] [overflow-wrap:anywhere] sm:text-base sm:leading-5">{slashBreaks(m.home.name)}</span>
        <Crest picture={m.home.crest} name={m.home.name} />
      </div>
      <div className="flex w-24 min-w-0 flex-col items-center text-center sm:w-32">
        {result && m.homeScore != null ? (
          <span className="plakat text-2xl tabular-nums sm:text-3xl">
            <span aria-hidden>{formatScore(m.homeScore, m.awayScore!)}</span>
            <span className="sr-only">{scoreLabel(m.home.name, m.homeScore, m.away.name, m.awayScore!)}</span>
          </span>
        ) : (
          m.allDay ? (
            <span className="text-center text-xs font-semibold leading-4">
              <span className="block">{lang === "en" ? "Time" : "Tími"}</span>
              <span className="block">{lang === "en" ? "TBC" : "ÓSTAÐFEST"}</span>
            </span>
          ) : (
            <span className="plakat text-2xl tabular-nums sm:text-3xl">{formatTime(m.startsAt, lang)}</span>
          )
        )}
        <span className="break-words text-xs leading-4 text-ink-2">{m.competition}</span>
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <Crest picture={m.away.crest} name={m.away.name} />
        <span lang="is" className="min-w-0 hyphens-auto break-words text-sm font-semibold leading-[18px] [overflow-wrap:anywhere] sm:text-base sm:leading-5">{slashBreaks(m.away.name)}</span>
      </div>
      <div className="col-span-3 mt-1 flex items-center justify-between gap-2 text-xs text-ink-2">
        <span className="break-words">
          {[m.venueName, m.city].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(" · ")}
          {m.national ? ` · ${s.national}` : ""}
        </span>
        {!result && m.ticketUrl ? (
          <span className="inline-flex items-center gap-1 font-semibold text-ink">
            <Ticket aria-hidden className="size-3.5" /> {t(lang).tickets}
          </span>
        ) : null}
      </div>
      <Link href={`/vidburdir/${m.slug}`} className="absolute inset-0 rounded-sm" aria-label={`${m.home.name} ${s.vs} ${m.away.name}`} />
    </li>
  );
}

function slashBreaks(name: string) {
  const parts = name.split("/");
  return parts.flatMap((part, i) => (i === 0 ? [part] : ["/", <wbr key={`${part}-${i}`} />, part]));
}

function groupByDay(rows: MatchRow[]): { day: string; items: MatchRow[] }[] {
  const m = new Map<string, MatchRow[]>();
  for (const r of rows) {
    const day = new Date(r.startsAt.getTime() - 4 * 3_600_000).toISOString().slice(0, 10);
    m.set(day, [...(m.get(day) ?? []), r]);
  }
  return [...m.entries()].map(([day, items]) => ({
    day,
    items: [...items].sort((a, b) => Number(a.allDay) - Number(b.allDay) || a.startsAt.getTime() - b.startsAt.getTime()),
  }));
}

export default async function SportsPage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const s = t(lang).sports;
  const now = new Date();
  const sp = await searchParams;
  const sport = first(sp.grein);
  const competition = first(sp.mot);
  const [fixtures, results, competitions, available] = await Promise.all([listFixtures({ sport, competition }, 30, now), listResults({ sport, competition }, 14, now), listCompetitions(now), listSports(now)]);
  const href = (patch: { grein?: string; mot?: string }) => {
    const q = new URLSearchParams();
    const merged = { grein: sport, mot: competition, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) q.set(k, v);
    const str = q.toString();
    return str ? `/ithrottir?${str}` : "/ithrottir";
  };
  const comps = competitions.filter((c) => !sport || c.sport === sport);
  const leagues = splitLeagues(comps, competition);
  const leagueChip = (c: (typeof comps)[number]) => (
    <Chip key={`${c.sport}-${c.key}`} href={href({ grein: c.sport, mot: c.key })} active={competition === c.key} title={c.name} className="h-12 shrink-0 whitespace-nowrap py-1.5 text-left leading-tight">
      {c.name}
    </Chip>
  );
  const days = groupByDay(fixtures);
  const resultDays = groupByDay(results);
  const sportTabs = SPORT_ORDER.filter((x) => available.some((a) => a.sport === x) || x === "basketball");

  return (
    <>
      <section className="border-b border-line" aria-labelledby="sports-title">
        <Container className="pt-5 sm:pt-8">
          <p className="eyebrow text-ink-2">
            {fixtures.length} {lang === "en" ? "fixtures" : "leikir framundan"} · {results.length} {lang === "en" ? "results" : "úrslit"}
          </p>
          <h1 id="sports-title" className="plakat mt-1 text-[40px] leading-[42px] sm:text-[56px] sm:leading-[56px]" style={{ color: sports.ink }}>
            {s.title}
          </h1>
          <p className="mt-3 max-w-[60ch] text-ink-2">{s.sub}</p>
          <InkRule ink={sports.ink} className="mt-4" />
          <nav aria-label={s.allSports} className="rail -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-5 sm:mx-0 sm:px-0">
            <Chip href={href({ grein: undefined, mot: undefined })} active={!sport} ink={sports.ink}>
              {s.allSports}
            </Chip>
            {sportTabs.map((x) => (
              <Chip key={x} href={href({ grein: x, mot: undefined })} active={sport === x} ink={sports.ink}>
                {s.sports[x] ?? x}
              </Chip>
            ))}
          </nav>
        </Container>
      </section>
      <Container>
        {comps.length ? (
          <nav aria-label={s.competition} className="mt-5">
            {/* Top leagues wrap onto lines instead of scrolling out of view; the rest sit behind a native disclosure, no script. */}
            <div className="rail -mx-4 flex gap-2 overflow-x-auto px-4 pe-10 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pe-0">
              <Chip href={href({ mot: undefined })} active={!competition}>
                {s.allCompetitions}
              </Chip>
              {leagues.top.map(leagueChip)}
              {leagues.rest.length ? (
                <details className="group shrink-0">
                  <summary className="inline-flex min-h-12 cursor-pointer list-none items-center gap-1.5 whitespace-nowrap rounded-sm border border-line-strong bg-paper px-3 text-sm font-semibold hover:bg-paper-3 [&::-webkit-details-marker]:hidden">
                    {lang === "en" ? "More leagues" : "Fleiri deildir"} <span className="tabular-nums text-ink-2">({leagues.rest.length})</span>
                  </summary>
                  <div className="mt-2 flex flex-wrap gap-2">{leagues.rest.map(leagueChip)}</div>
                </details>
              ) : null}
            </div>
          </nav>
        ) : null}
        {sport === "basketball" && fixtures.length === 0 ? <p className="mt-6 rounded-sm border border-line bg-paper-2 p-4 text-sm text-ink-2">{s.kkiNote}</p> : null}

        <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_380px]">
          <section aria-labelledby="fixtures">
            <h2 id="fixtures" className="plakat border-b-2 pb-2 text-2xl sm:text-3xl" style={{ borderColor: sports.ink }}>
              {s.fixtures}
            </h2>
            {days.length === 0 ? (
              <div className="mt-6">
                <EmptyState title={s.noFixtures} />
              </div>
            ) : (
              <div className="mt-6 flex flex-col gap-8">
                {days.map((d) => {
                  const date = parseDay(d.day);
                  return (
                    <section key={d.day} aria-labelledby={`f-${d.day}`}>
                      <h3 id={`f-${d.day}`} className="display mb-3 text-lg">
                        {formatWeekdayDate(date, lang)}
                      </h3>
                      <ul className="flex flex-col gap-2">
                        {d.items.map((m) => (
                          <MatchLine key={m.eventId} m={m} lang={lang} result={false} />
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
            )}
          </section>
          <aside aria-labelledby="results">
            <h2 id="results" className="plakat border-b-2 border-ink pb-2 text-2xl sm:text-3xl">
              {s.results}
            </h2>
            {resultDays.length === 0 ? (
              <div className="mt-6">
                <EmptyState title={s.noResults} />
              </div>
            ) : (
              <div className="mt-6 flex flex-col gap-6">
                {resultDays.map((d) => {
                  const date = parseDay(d.day);
                  return (
                    <section key={d.day} aria-labelledby={`r-${d.day}`}>
                      <h3 id={`r-${d.day}`} className="display mb-2 text-base text-ink-2">
                        {formatWeekdayDate(date, lang)}
                      </h3>
                      <ul className="flex flex-col gap-2">
                        {d.items.map((m) => (
                          <MatchLine key={m.eventId} m={m} lang={lang} result />
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      </Container>
    </>
  );
}
