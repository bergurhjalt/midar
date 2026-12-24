import { List, Map as MapIcon } from "lucide-react";
import type { Metadata } from "next";
import { EventGrid } from "@/components/cards/event-card";
import { DateStrip } from "@/components/date-strip";
import { DayList } from "@/components/day-list";
import { EventRail } from "@/components/event-rail";
import { FilterBar } from "@/components/filters";
import { Link } from "@/components/lang";
import { LazyMap, type MapPoint } from "@/components/map";
import { SearchForm } from "@/components/site-chrome";
import { ButtonLink, Container, EmptyState, PageTitle } from "@/components/ui";
import { categoryDef } from "@/lib/categories";
import { parsePageParams, toPageParams, type EventFilters, type PageView } from "@/lib/filters";
import { categoryName, eventTitle, localize, t, toLang, type Lang } from "@/lib/i18n";
import { alternates, buildDescription, openGraph } from "@/lib/seo";
import { PAGE_SIZE, sliceDayGroups } from "@/lib/day-groups";
import { formatWhen, isoDay, startOfDay, type WhenKey } from "@/lib/time";
import { daysWithEvents, listByDay, listOngoing, searchEvents, type EventSummary } from "@/server/data/events";
import { getCategoryBySlug, listRegions } from "@/server/data/places";
import { forLang, say } from "@/lib/say";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const COPY = {
  is: {
    when: { idag: "Í dag", ikvold: "Í kvöld", amorgun: "Á morgun", helgin: "Um helgina", vikan: "Næstu 7 dagar", manudur: "Næsti mánuður" } as Record<WhenKey, string>,
    search: (q: string) => `Leit: „${q}“`,
    kids: "Fyrir börn",
    free: "Viðburðir án miðasölu",
    fresh: "Nýtt í sölu",
    events: "Dagskrá",
    inCity: (c: string) => `: ${c}`,
    desc: (title: string) => `${title}. Síaðu eftir degi, flokki, svæði og verði. Tímar, staðir og verð eins og skipuleggjendur birta þau.`,
    country: (title: string) => `${title} á Íslandi`,
    allTitle: "Dagskrá: allir viðburðir á Íslandi næstu daga",
    view: "Sýn",
    list: "Listi",
    map: "Kort",
    results: "Niðurstöður",
    none: "Ekkert fannst",
    tryOther: "Prófaðu annan dag eða",
    clear: "hreinsaðu síurnar",
    pages: "Síður",
    prev: "Fyrri síða",
    next: "Næsta síða",
    moreDays: "Fleiri dagar",
    showMore: "Sýna fleiri",
    shown: (n: number, total: number) => `Sýni ${n} af ${total}`,
    ongoingNote: "Sýningar og vikuleg dagskrá eru hér fyrir neðan, ekki í daglistanum.",
  },
  en: {
    when: { idag: "Today", ikvold: "Tonight", amorgun: "Tomorrow", helgin: "This weekend", vikan: "Next 7 days", manudur: "Next month" } as Record<WhenKey, string>,
    search: (q: string) => `Search: “${q}”`,
    kids: "For kids",
    free: "Events with no ticket sale",
    fresh: "Just on sale",
    events: "What's on",
    inCity: (c: string) => `in ${c}`,
    desc: (title: string) => `${title}. Filter by day, category, region and price. Times, venues and prices as the organisers publish them.`,
    country: (title: string) => `${title} in Iceland`,
    allTitle: "What's on: every event in Iceland in the coming days",
    view: "View",
    list: "List",
    map: "Map",
    results: "Results",
    none: "Nothing found",
    tryOther: "Try another day or",
    clear: "clear the filters",
    pages: "Pages",
    prev: "Previous page",
    next: "Next page",
    moreDays: "More days",
    showMore: "Show more",
    shown: (n: number, total: number) => `Showing ${n} of ${total}`,
    ongoingNote: "Exhibitions and weekly programmes are listed below, not in the day list.",
  },
  de: { when: { idag: "Heute", ikvold: "Heute Abend", amorgun: "Morgen", helgin: "Am Wochenende", vikan: "Nächste 7 Tage", manudur: "Nächster Monat" } as Record<WhenKey, string>, search: (q: string) => `Suche: „${q}“`, kids: "Für Kinder", free: "Veranstaltungen ohne Kartenverkauf", fresh: "Neu im Verkauf", events: "Programm", inCity: (c: string) => `in ${c}`, desc: (title: string) => `${title}. Filtern nach Tag, Rubrik, Region und Preis. Zeiten, Orte und Preise, wie die Veranstalter sie veröffentlichen.`, country: (title: string) => `${title} in Island`, allTitle: "Programm: alle Veranstaltungen in Island in den nächsten Tagen", view: "Ansicht", list: "Liste", map: "Karte", results: "Treffer", none: "Nichts gefunden", tryOther: "Anderen Tag versuchen oder", clear: "Filter löschen", pages: "Seiten", prev: "Vorherige Seite", next: "Nächste Seite", moreDays: "Weitere Tage", showMore: "Mehr zeigen", shown: (n: number, total: number) => `${n} von ${total}`, ongoingNote: "Ausstellungen und wöchentliche Programme stehen unten, nicht in der Tagesliste." },
  fr: { when: { idag: "Aujourd'hui", ikvold: "Ce soir", amorgun: "Demain", helgin: "Ce week-end", vikan: "7 prochains jours", manudur: "Mois prochain" } as Record<WhenKey, string>, search: (q: string) => `Recherche : « ${q} »`, kids: "Pour les enfants", free: "Événements sans billetterie", fresh: "Nouveautés en vente", events: "Programme", inCity: (c: string) => `à ${c}`, desc: (title: string) => `${title}. Filtrez par jour, catégorie, région et prix. Horaires, lieux et prix tels que les organisateurs les publient.`, country: (title: string) => `${title} en Islande`, allTitle: "Programme : tous les événements en Islande dans les prochains jours", view: "Vue", list: "Liste", map: "Carte", results: "Résultats", none: "Rien trouvé", tryOther: "Essayez un autre jour ou", clear: "effacez les filtres", pages: "Pages", prev: "Page précédente", next: "Page suivante", moreDays: "Plus de jours", showMore: "Voir plus", shown: (n: number, total: number) => `${n} sur ${total}`, ongoingNote: "Les expositions et les programmes hebdomadaires sont listés plus bas, pas dans la liste du jour." },
  es: { when: { idag: "Hoy", ikvold: "Esta noche", amorgun: "Mañana", helgin: "Este fin de semana", vikan: "Próximos 7 días", manudur: "Próximo mes" } as Record<WhenKey, string>, search: (q: string) => `Búsqueda: «${q}»`, kids: "Para niños", free: "Eventos sin venta de entradas", fresh: "Recién a la venta", events: "Agenda", inCity: (c: string) => `en ${c}`, desc: (title: string) => `${title}. Filtra por día, categoría, zona y precio. Horarios, lugares y precios tal como los publican los organizadores.`, country: (title: string) => `${title} en Islandia`, allTitle: "Agenda: todos los eventos en Islandia en los próximos días", view: "Vista", list: "Lista", map: "Mapa", results: "Resultados", none: "No se encontró nada", tryOther: "Prueba otro día o", clear: "borra los filtros", pages: "Páginas", prev: "Página anterior", next: "Página siguiente", moreDays: "Más días", showMore: "Mostrar más", shown: (n: number, total: number) => `${n} de ${total}`, ongoingNote: "Las exposiciones y los programas semanales están más abajo, no en la lista del día." },
  it: { when: { idag: "Oggi", ikvold: "Stasera", amorgun: "Domani", helgin: "Questo fine settimana", vikan: "Prossimi 7 giorni", manudur: "Prossimo mese" } as Record<WhenKey, string>, search: (q: string) => `Ricerca: «${q}»`, kids: "Per bambini", free: "Eventi senza vendita di biglietti", fresh: "Appena in vendita", events: "Programma", inCity: (c: string) => `a ${c}`, desc: (title: string) => `${title}. Filtra per giorno, categoria, zona e prezzo. Orari, luoghi e prezzi come li pubblicano gli organizzatori.`, country: (title: string) => `${title} in Islanda`, allTitle: "Programma: tutti gli eventi in Islanda nei prossimi giorni", view: "Vista", list: "Elenco", map: "Mappa", results: "Risultati", none: "Nessun risultato", tryOther: "Prova un altro giorno o", clear: "cancella i filtri", pages: "Pagine", prev: "Pagina precedente", next: "Pagina successiva", moreDays: "Altri giorni", showMore: "Mostra altro", shown: (n: number, total: number) => `${n} di ${total}`, ongoingNote: "Mostre e programmi settimanali sono più sotto, non nell'elenco del giorno." },
  pl: { when: { idag: "Dziś", ikvold: "Dziś wieczorem", amorgun: "Jutro", helgin: "W weekend", vikan: "Najbliższe 7 dni", manudur: "Następny miesiąc" } as Record<WhenKey, string>, search: (q: string) => `Szukaj: „${q}”`, kids: "Dla dzieci", free: "Wydarzenia bez sprzedaży biletów", fresh: "Nowości w sprzedaży", events: "Program", inCity: (c: string) => `w ${c}`, desc: (title: string) => `${title}. Filtruj według dnia, kategorii, regionu i ceny. Godziny, miejsca i ceny tak, jak podają je organizatorzy.`, country: (title: string) => `${title} na Islandii`, allTitle: "Program: wszystkie wydarzenia na Islandii w najbliższych dniach", view: "Widok", list: "Lista", map: "Mapa", results: "Wyniki", none: "Nic nie znaleziono", tryOther: "Spróbuj innego dnia albo", clear: "wyczyść filtry", pages: "Strony", prev: "Poprzednia strona", next: "Następna strona", moreDays: "Więcej dni", showMore: "Pokaż więcej", shown: (n: number, total: number) => `${n} z ${total}`, ongoingNote: "Wystawy i programy cotygodniowe są poniżej, nie na liście dnia." },
  zh: { when: { idag: "今天", ikvold: "今晚", amorgun: "明天", helgin: "本周末", vikan: "未来 7 天", manudur: "下个月" } as Record<WhenKey, string>, search: (q: string) => `搜索：“${q}”`, kids: "儿童", free: "无需购票的活动", fresh: "刚刚开售", events: "日程", inCity: (c: string) => `${c}`, desc: (title: string) => `${title}。可按日期、类别、地区和价格筛选。时间、场地和价格以主办方公布为准。`, country: (title: string) => `冰岛的${title}`, allTitle: "日程：未来几天冰岛的全部活动", view: "视图", list: "列表", map: "地图", results: "结果", none: "没有找到", tryOther: "换一天，或", clear: "清除筛选", pages: "分页", prev: "上一页", next: "下一页", moreDays: "更多日期", showMore: "显示更多", shown: (n: number, total: number) => `显示 ${n} / ${total}`, ongoingNote: "展览和每周节目列在下方，不在当日列表里。" },
  ja: { when: { idag: "今日", ikvold: "今夜", amorgun: "明日", helgin: "今週末", vikan: "今後 7 日", manudur: "来月" } as Record<WhenKey, string>, search: (q: string) => `検索: 「${q}」`, kids: "子ども向け", free: "チケット販売のないイベント", fresh: "販売開始したばかり", events: "予定", inCity: (c: string) => `${c}`, desc: (title: string) => `${title}。日付、カテゴリ、地域、料金で絞り込めます。時刻、会場、料金は主催者の発表どおりです。`, country: (title: string) => `アイスランドの${title}`, allTitle: "予定: 今後数日のアイスランドの全イベント", view: "表示", list: "一覧", map: "地図", results: "結果", none: "見つかりませんでした", tryOther: "別の日にするか、", clear: "絞り込みを消す", pages: "ページ", prev: "前のページ", next: "次のページ", moreDays: "ほかの日", showMore: "さらに表示", shown: (n: number, total: number) => `${total} 件中 ${n} 件`, ongoingNote: "展覧会と毎週の予定は下にあり、その日の一覧には入りません。" },
};

function titleFor(f: EventFilters, lang: Lang, category?: { slug: string; name: string } | null) {
  const c = forLang(lang, COPY);
  if (f.q) return c.search(f.q);
  const parts: string[] = [];
  if (f.kids) parts.push(c.kids);
  else if (category) parts.push(categoryName(category, lang));
  else if (f.free) parts.push(c.free);
  else if (f.newOnSale) parts.push(c.fresh);
  else parts.push(c.events);
  if (f.when) parts.push(c.when[f.when].toLowerCase());
  const title = parts.join(" ");
  // Icelandic: a colon before the town, so the name needs no dative ("Dagskrá: Hafnarfjörður").
  return f.city ? `${title}${say(lang, "", " ")}${c.inCity(f.city)}` : title;
}

/** `?dagur=today` is a stable link target; resolve it to the actual day. */
function normalizeDay(raw: Record<string, string | string[] | undefined>, now: Date) {
  const d = Array.isArray(raw.dagur) ? raw.dagur[0] : raw.dagur;
  return d === "today" ? { ...raw, dagur: isoDay(startOfDay(now)) } : raw;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  const { filters } = parsePageParams(normalizeDay(await searchParams, new Date()));
  const category = filters.category ? await getCategoryBySlug(filters.category) : null;
  const c = forLang(lang, COPY);
  const base = titleFor(filters, lang, category);
  // The page heading stays short; the document title says where, so search results read on their own.
  const title = filters.q || filters.city ? base : base === c.events ? c.allTitle : c.country(base);
  const noindex = Boolean(filters.q) || filters.page > 1 || Boolean(filters.from || filters.to || filters.day);
  return {
    title,
    description: buildDescription([c.desc(title)]),
    alternates: alternates("/vidburdir", lang), openGraph: openGraph({ path: "/vidburdir", lang }),
    robots: noindex ? { index: false, follow: true } : undefined,
  };
}

/** One marker per venue, listing up to five of its events. */
function groupByVenue(items: EventSummary[], lang: Lang): MapPoint[] {
  const byVenue = new Map<string, MapPoint>();
  for (const e of items) {
    if (e.lat == null || e.lng == null || !e.venueSlug) continue;
    const line = `${eventTitle(e, lang)} · ${formatWhen(e.nextStart, undefined, lang, e.allDay)}`;
    const p = byVenue.get(e.venueSlug);
    if (p) {
      if (p.lines && p.lines.length < 5) p.lines.push(line);
    } else {
      byVenue.set(e.venueSlug, { id: e.venueSlug, lat: e.lat, lng: e.lng, title: e.venueName ?? "", lines: [line], href: localize(`/stadir/${e.venueSlug}`, lang) });
    }
  }
  return [...byVenue.values()];
}

const viewLinkClass = "inline-flex h-12 items-center gap-1.5 rounded-xs px-3 text-sm font-medium aria-[current=true]:bg-ink aria-[current=true]:text-paper";

export default async function EventsPage({ params, searchParams }: Props) {
  const lang = toLang((await params).lang);
  const c = forLang(lang, COPY);
  const s = t(lang);
  const now = new Date();
  const { filters, view } = parsePageParams(normalizeDay(await searchParams, now));
  const ink = categoryDef(filters.category)?.ink;
  // The day list covers the selected day, or the next 7 days when no time is chosen. Searches,
  // sorts other than time, and explicit ranges use the flat paged list instead.
  const useDays = !filters.q && filters.sort === "dags" && !filters.from && !filters.to && filters.when !== "manudur" && view !== "kort" && !filters.newOnSale;
  const span = filters.day ? 1 : filters.when === "ikvold" ? 1 : filters.when === "amorgun" ? 1 : filters.when === "helgin" ? 4 : 7;
  const from = filters.day ? new Date(`${filters.day}T00:00:00Z`) : filters.when === "amorgun" ? new Date(startOfDay(now).getTime() + 86_400_000) : filters.when === "helgin" ? (() => {
    const dow = now.getUTCDay();
    const daysToFri = dow === 0 ? -2 : dow === 6 ? -1 : 5 - dow;
    return new Date(startOfDay(now).getTime() + Math.max(0, daysToFri) * 86_400_000);
  })() : startOfDay(now);

  const [dayResult, flat, regions, category, available, ongoing] = await Promise.all([
    useDays ? listByDay(filters, { from, days: span, perDay: filters.day || span === 1 ? 200 : 24, now }) : Promise.resolve(null),
    useDays ? Promise.resolve(null) : searchEvents(filters, now),
    listRegions(lang),
    filters.category ? getCategoryBySlug(filters.category) : null,
    daysWithEvents(filters, 14, now),
    useDays && !filters.kinds ? listOngoing({ category: filters.category, region: filters.region, free: filters.free, kids: filters.kids }, 10, now) : Promise.resolve([]),
  ]);
  const title = titleFor(filters, lang, category);
  const total = dayResult ? dayResult.total : flat!.total;
  const paged = dayResult ? sliceDayGroups(dayResult.groups, Math.max(1, filters.page) * PAGE_SIZE) : null;
  // The day the next step's first card sits in, so "Sýna fleiri" lands where the reader left off.
  const nextDay = (() => {
    if (!dayResult || !paged?.more) return null;
    let seen = 0;
    for (const group of dayResult.groups) {
      seen += group.items.length;
      if (seen > paged.shown) return group.day;
    }
    return null;
  })();
  const href = (patch: Partial<EventFilters> & { view?: PageView }) => `/vidburdir?${toPageParams({ ...filters, page: undefined, view, ...patch }).toString()}`;
  const hrefFor = (sel: { day?: string; when?: WhenKey }) => href({ day: sel.day, when: sel.when });

  return (
    <Container>
      <PageTitle sub={<span aria-live="polite">{total ? t(lang).resultsCount(total) : c.none}</span>} ink={ink} eyebrow={category ? categoryName(category, lang) : undefined}>
        {title}
      </PageTitle>
      <SearchForm lang={lang} defaultValue={filters.q} className="mb-4 max-w-xl md:hidden" />

      <DateStrip lang={lang} selectedDay={filters.day} selectedWhen={filters.when} hrefFor={hrefFor} available={available} now={now} />

      <div className="mt-4 flex items-center gap-3">
        <FilterBar filters={filters} regions={regions} view={view} className="min-w-0 flex-1" />
        <div role="group" aria-label={c.view} className="hidden shrink-0 gap-0.5 rounded-sm border border-line-strong bg-paper-2 p-0.5 sm:flex">
          <Link href={href({ view: "listi" })} aria-current={view === "listi" ? "true" : undefined} className={viewLinkClass}>
            <List aria-hidden className="size-4" /> {c.list}
          </Link>
          <Link href={href({ view: "kort" })} aria-current={view === "kort" ? "true" : undefined} className={viewLinkClass}>
            <MapIcon aria-hidden className="size-4" /> {c.map}
          </Link>
        </div>
      </div>

      {view === "kort" && flat ? (
        <div className="mt-6">
          <LazyMap points={groupByVenue(flat.items, lang)} frameClassName="h-[60vh] min-h-80" initiallyOpen />
        </div>
      ) : null}

      <section className="mt-8" aria-labelledby="nidurstodur">
        <h2 id="nidurstodur" className="sr-only">
          {c.results}
        </h2>
        {dayResult && paged ? (
          <>
            <DayList groups={paged.groups} lang={lang} ink={ink} now={now} dayHref={(day) => href({ day, when: undefined })} />
            {paged.more ? (
              <nav aria-label={c.pages} className="mt-10 flex flex-col items-center gap-2">
                <p className="text-sm text-ink-2">{c.shown(paged.shown, total)}</p>
                <ButtonLink variant="secondary" href={`${href({ page: filters.page + 1 })}${nextDay ? `#dagur-${nextDay}` : ""}`} rel="next">
                  {c.showMore}
                </ButtonLink>
              </nav>
            ) : null}
            {!paged.more && !filters.day && filters.when !== "ikvold" && filters.when !== "amorgun" ? (
              <div className="mt-10 flex justify-center">
                <ButtonLink variant="secondary" href={href({ when: "manudur", day: undefined })}>
                  {c.moreDays}
                </ButtonLink>
              </div>
            ) : null}
          </>
        ) : flat!.items.length === 0 ? (
          <EmptyState title={c.none}>
            {c.tryOther}{" "}
            <Link href="/vidburdir" className="font-semibold underline underline-offset-4">
              {c.clear}
            </Link>
            .
          </EmptyState>
        ) : (
          <EventGrid events={flat!.items} lang={lang} priorityCount={4} now={now} />
        )}
      </section>

      {flat && (filters.page > 1 || flat.hasMore) ? (
        <nav aria-label={c.pages} className="mt-10 flex items-center justify-between">
          {filters.page > 1 ? (
            <ButtonLink variant="secondary" href={href({ page: filters.page - 1 })}>
              {c.prev}
            </ButtonLink>
          ) : (
            <span />
          )}
          {flat.hasMore ? (
            <ButtonLink variant="secondary" href={href({ page: filters.page + 1 })}>
              {c.next}
            </ButtonLink>
          ) : null}
        </nav>
      ) : null}

      {ongoing.length ? <EventRail title={s.rails.alsoOngoing} href={href({ kinds: ["exhibition", "programme"] })} events={ongoing} lang={lang} ink="var(--cat-syningar)" eyebrow={c.ongoingNote} now={now} /> : null}
    </Container>
  );
}
