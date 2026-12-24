import type { Dict } from "../lib/i18n";

type Words = {
  htmlLang: string;
  locale: string;
  ogLocale: string;
  skip: string;
  nav: Dict["nav"];
  mainMenu: string;
  menu: string;
  categoryBar: string;
  footerNav: string;
  homeAria: string;
  searchLabel: string;
  searchPlaceholder: string;
  tagline: string;
  mapCredit: string;
  allEvents: string;
  all: string;
  tonight: string;
  tomorrow: string;
  weekend: string;
  free: string;
  forKids: string;
  seeAll: string;
  switchTo: string;
  switchLabel: string;
  heroTitle: string;
  heroAccent: string;
  heroSub: string;
  heroCount: string;
  quickLinks: string;
  rails: Dict["rails"];
  nothingTonight: string;
  nothingToday: string;
  dinnerSoon: string;
  homeSearch: string;
  homeCount: string;
  seeTomorrow: string;
  soldOut: string;
  onSaleFrom: string;
  newOnSale: string;
  showings: string;
  dates: string;
  eventsCount: string;
  eventsNone: string;
  resultsCount: string;
  save: string;
  saved: string;
  saveLabel: string;
  unsaveLabel: string;
  share: string;
  linkCopied: string;
  copyLink: string;
  tickets: string;
  opensNewTab: string;
  moreInfo: string;
  source: string;
  about: string;
  datesTitle: string;
  showtimesTitle: string;
  noDates: string;
  noDatesSub: string;
  postponed: string;
  when: string;
  where: string;
  organizer: string;
  moreHere: string;
  openMap: string;
  at: string;
  today: string;
  tonightShort: string;
  tomorrowShort: string;
  until: string;
  opens: string;
  runsNow: string;
  runsUntil: string;
  lastDayToday: string;
  weekly: string;
  priceFrom: string;
  kr: string;
  addToCalendar: string;
  subscribeCalendar: string;
  subscribeCalendarHint: string;
  follow: string;
  followTitle: string;
  email: string;
  emailPlaceholder: string;
  followSent: string;
  digestTitle: string;
  digestSub: string;
  region: string;
  regions: Dict["regions"];
  signUp: string;
  digestSent: string;
  invalidEmail: string;
  tryAgain: string;
  privacyNote: string;
  plan: Omit<Dict["plan"], "make"> & { make: string };
  searchResults: string;
  map: string;
  list: string;
  filters: Omit<Dict["filters"], "active"> & { active: string };
  dateStrip: Dict["dateStrip"];
  dayList: Omit<Dict["dayList"], "more"> & { more: string };
  kinds: Dict["kinds"];
  film: Omit<Dict["film"], "runtime" | "moreTimes" | "inCinemas"> & { runtime: string; moreTimes: string; inCinemas: string };
  sports: Dict["sports"];
  theatre: Omit<Dict["theatre"], "dates"> & { dates: string };
  vertical: Omit<Dict["vertical"], "count"> & { count: string };
  generated: Dict["generated"];
  notFound: Dict["notFound"];
  serverError: Dict["serverError"];
};

const fill = (template: string, vars: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));

/** Count nouns that the templates store in the plural. Icelandic, English, Chinese and Japanese keep the stored form. */
const ONE: Record<string, [string, string][]> = {
  de: [["Veranstaltungen", "Veranstaltung"], ["Vorstellungen", "Vorstellung"], ["Termine", "Termin"], ["Kinos", "Kino"]],
  fr: [["événements", "événement"], ["séances", "séance"], ["dates", "date"], ["cinémas", "cinéma"], ["représentations", "représentation"], ["filtres", "filtre"]],
  es: [["eventos", "evento"], ["sesiones", "sesión"], ["fechas", "fecha"], ["cines", "cine"], ["funciones", "función"], ["filtros", "filtro"]],
  it: [["eventi", "evento"], ["proiezioni", "proiezione"], ["date", "data"], ["repliche", "replica"], ["filtri", "filtro"]],
};
const PL: [string, string, string][] = [
  ["wydarzeń", "wydarzenie", "wydarzenia"],
  ["seansów", "seans", "seanse"],
  ["terminów", "termin", "terminy"],
  ["kin", "kino", "kina"],
  ["spektakli", "spektakl", "spektakle"],
  ["filtrów", "filtr", "filtry"],
  ["nadchodzących wydarzeń", "nadchodzące wydarzenie", "nadchodzące wydarzenia"],
];

function agree(lang: string, n: number, text: string): string {
  if (lang === "pl") {
    const rule = new Intl.PluralRules("pl").select(n);
    let out = text;
    const forms = [...PL].sort((a, b) => b[0].length - a[0].length);
    for (const [many, one, few] of forms) out = out.replaceAll(many, rule === "one" ? one : rule === "few" ? few : many);
    return out;
  }
  if (n !== 1) return text;
  let out = text;
  for (const [many, one] of ONE[lang] ?? []) out = out.replaceAll(many, one);
  return out;
}

/** Whole count sentences, so the adjective follows the number. */
const ACTIVE: Partial<Record<string, { one: string; few?: string; other: string }>> = {
  fr: { one: "{n} filtre actif", other: "{n} filtres actifs" },
  es: { one: "{n} filtro activo", other: "{n} filtros activos" },
  it: { one: "{n} filtro attivo", other: "{n} filtri attivi" },
  pl: { one: "{n} filtr włączony", few: "{n} filtry włączone", other: "{n} filtrów włączonych" },
};
const UPCOMING: Partial<Record<string, { one: string; few?: string; other: string }>> = {
  es: { one: "{n} evento próximo", other: "{n} eventos próximos" },
  pl: { one: "{n} nadchodzące wydarzenie", few: "{n} nadchodzące wydarzenia", other: "{n} nadchodzących wydarzeń" },
};

function counted(lang: string, n: number, forms: { one: string; few?: string; other: string } | undefined, fallback: string): string {
  if (!forms) return agree(lang, n, fallback);
  const rule = new Intl.PluralRules(lang).select(n);
  const template = rule === "one" ? forms.one : rule === "few" && forms.few ? forms.few : forms.other;
  return fill(template, { n });
}

/** Builds a dictionary. Templates use {n}, {d}, {p}, {t}, {name}, {when}, {h} and {m}. */
export function makeDict(words: Words): Dict {
  return {
    ...words,
    heroCount: (n) => agree(words.htmlLang, Number(n), fill(words.heroCount, { n })),
    homeCount: (n, when) => agree(words.htmlLang, Number(n), fill(words.homeCount, { n, when })),
    onSaleFrom: (d) => fill(words.onSaleFrom, { d }),
    showings: (n) => agree(words.htmlLang, Number(n), fill(words.showings, { n })),
    dates: (n) => agree(words.htmlLang, Number(n), fill(words.dates, { n })),
    eventsCount: (n) => (n === 0 ? words.eventsNone : agree(words.htmlLang, Number(n), fill(words.eventsCount, { n }))),
    resultsCount: (n) => agree(words.htmlLang, Number(n), fill(words.resultsCount, { n })),
    saveLabel: (title) => fill(words.saveLabel, { t: title }),
    unsaveLabel: (title) => fill(words.unsaveLabel, { t: title }),
    runsUntil: (d) => fill(words.runsUntil, { d }),
    priceFrom: (p) => fill(words.priceFrom, { p }),
    kr: (n) => fill(words.kr, { n }),
    followTitle: (name) => fill(words.followTitle, { name }),
    plan: { ...words.plan, make: (n) => fill(words.plan.make, { n }) },
    filters: { ...words.filters, active: (n) => counted(words.htmlLang, Number(n), ACTIVE[words.htmlLang], fill(words.filters.active, { n })) },
    dayList: { ...words.dayList, more: (n) => fill(words.dayList.more, { n }) },
    film: {
      ...words.film,
      runtime: (m) => fill(words.film.runtime, { h: Math.floor(m / 60), m: m % 60 }),
      moreTimes: (n) => fill(words.film.moreTimes, { n }),
      inCinemas: (n) => agree(words.htmlLang, Number(n), fill(words.film.inCinemas, { n })),
    },
    theatre: { ...words.theatre, dates: (n) => agree(words.htmlLang, Number(n), fill(words.theatre.dates, { n })) },
    vertical: { ...words.vertical, count: (n) => counted(words.htmlLang, Number(n), UPCOMING[words.htmlLang], fill(words.vertical.count, { n })) },
  };
}
