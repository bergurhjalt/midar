/**
 * Two languages: Icelandic at the root (/vidburdir) and English under /en (/en/vidburdir). Page
 * URLs keep their Icelandic slugs in both; only the prefix changes. The proxy rewrites Icelandic
 * paths to /is/... internally, so every page lives under app/[lang] and stays statically cached
 * per language. No cookie: the language is in the URL, so links can be shared.
 */
export const LANGS = ["is", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "is";

export const isLang = (v: unknown): v is Lang => v === "is" || v === "en";
export const toLang = (v: unknown): Lang => (isLang(v) ? v : DEFAULT_LANG);

/** "/vidburdir" → "/en/vidburdir" in English. Leaves absolute URLs, API and admin paths alone. */
export function localize(href: string, lang: Lang): string {
  if (lang === DEFAULT_LANG || !href.startsWith("/") || href.startsWith("//")) return href;
  if (/^\/(api|admin|dagatal|_next)(\/|$)/.test(href) || href.startsWith("/en/") || href === "/en") return href;
  return href === "/" ? "/en" : `/en${href}`;
}

/** The same page in the other language. `pathname` is what the browser shows. */
export function switchLanguage(pathname: string, to: Lang): string {
  const bare = pathname === "/en" ? "/" : pathname.startsWith("/en/") ? pathname.slice(3) : pathname;
  return localize(bare, to);
}

/** Title in the reader's language when the event has one. */
export function eventTitle(e: { title: string; titleEn?: string | null }, lang: Lang): string {
  return lang === "en" && e.titleEn ? e.titleEn : e.title;
}

const CATEGORY_EN: Record<string, string> = {
  tonlist: "Music",
  uppistand: "Comedy",
  leikhus: "Theatre",
  ithrottir: "Sports",
  fjolskyldan: "Family",
  syningar: "Exhibitions",
  namskeid: "Courses and talks",
  "matur-og-drykkur": "Food and drink",
  naeturlif: "Nightlife",
  hatidir: "Festivals",
  truarlegt: "Church services",
  kvikmyndir: "Film",
};

export function categoryName(c: { slug: string; name: string }, lang: Lang): string {
  return lang === "en" ? (CATEGORY_EN[c.slug] ?? c.name) : c.name;
}

const is = {
  htmlLang: "is",
  locale: "is-IS",
  ogLocale: "is_IS",
  skip: "Fara beint í efni",
  nav: { home: "Heim", events: "Viðburðir", venues: "Staðir", saved: "Vistað", categories: "Flokkar", festivals: "Hátíðir", submit: "Senda inn viðburð" },
  mainMenu: "Aðalvalmynd",
  menu: "Valmynd",
  footerNav: "Fótur",
  homeAria: "forsíða",
  searchLabel: "Leita að viðburðum",
  searchPlaceholder: "Leita að viðburði, stað eða listamanni",
  tagline: "Allir viðburðir á Íslandi á einum stað",
  mapCredit: "Flokkamyndir frá Unsplash. Kortagögn © OpenStreetMap.",
  allEvents: "Allir viðburðir",
  tonight: "Í kvöld",
  tomorrow: "Á morgun",
  weekend: "Um helgina",
  free: "Ókeypis",
  forKids: "Fyrir börn",
  seeAll: "Sjá allt",
  switchTo: "English",
  switchLabel: "Switch to English",
  heroTitle: "Hvað er að gerast",
  heroSub: "Allir viðburðir á Íslandi á einum stað, frá tónleikum til námskeiða.",
  quickLinks: "Flýtileiðir",
  rails: {
    tonight: "Í kvöld",
    tonightTomorrow: "Í kvöld og á morgun",
    nextDays: "Næstu daga",
    weekend: "Um helgina",
    thisWeek: "Í vikunni",
    soon: "Á næstunni",
    newOnSale: "Nýtt í sölu",
    recentlyOnSale: "Nýlega komið í sölu",
    popular: "Vinsælt",
    highlights: "Stórviðburðir framundan",
    editorsPicks: "Val ritstjórnar",
    kids: "Fyrir börn",
    similar: "Svipaðir viðburðir",
    festivals: "Hátíðir",
  },
  nothingTonight: "Ekkert meira á dagskrá í kvöld.",
  seeTomorrow: "Sjáðu hvað er á morgun",
  soldOut: "Uppselt",
  onSaleFrom: (d: string) => `Í sölu ${d}`,
  newOnSale: "Nýtt í sölu",
  showings: (n: number) => `${n} ${plural(n, "sýning", "sýningar")}`,
  dates: (n: number) => `${n} ${plural(n, "dagsetning", "dagsetningar")}`,
  eventsCount: (n: number) => (n === 0 ? "Ekkert á dagskrá" : `${n} ${plural(n, "viðburður", "viðburðir")}`),
  save: "Vista",
  saved: "Vistað",
  saveLabel: (t: string) => `Vista ${t}`,
  unsaveLabel: (t: string) => `Fjarlægja ${t} úr vistuðu`,
  share: "Deila",
  linkCopied: "Hlekkur afritaður",
  copyLink: "Afritaðu hlekkinn",
  tickets: "Miðar",
  opensNewTab: "opnast í nýjum flipa",
  moreInfo: "Nánari upplýsingar",
  source: "Heimild",
  about: "Um viðburðinn",
  datesTitle: "Dagsetningar",
  noDates: "Engar dagsetningar á dagskrá",
  noDatesSub: "Viðburðurinn er liðinn eða nýjar dagsetningar ekki komnar.",
  postponed: "Frestað",
  when: "Hvenær",
  where: "Hvar",
  organizer: "Skipuleggjandi",
  moreHere: "Fleira á þessum stað",
  openMap: "Opna kort",
  at: "kl.",
  today: "Í dag",
  tonightShort: "Í kvöld",
  tomorrowShort: "Á morgun",
  priceFrom: (p: string) => `Frá ${p}`,
  kr: (n: string) => `${n} kr.`,
  addToCalendar: "Bæta í dagatal",
  subscribeCalendar: "Áskrift í dagatali",
  subscribeCalendarHint: "Nýir viðburðir birtast sjálfkrafa í Google eða Apple dagatali.",
  follow: "Fylgjast með",
  followTitle: (name: string) => `Fáðu póst þegar eitthvað nýtt frá ${name} fer í sölu`,
  email: "Netfang",
  emailPlaceholder: "netfang@daemi.is",
  followSent: "Við sendum þér staðfestingarpóst. Smelltu á hlekkinn til að byrja að fylgjast með.",
  digestTitle: "Helgin í pósthólfið",
  digestSub: "Það besta um helgina, á fimmtudögum. Engin auglýsing, afskráning með einum smelli.",
  region: "Svæði",
  regions: { hofudborgarsvaedid: "Höfuðborgarsvæðið", akureyri: "Akureyri og Norðurland", allt: "Allt landið" },
  signUp: "Skrá mig",
  digestSent: "Takk! Staðfestu skráninguna með hlekknum sem við sendum þér.",
  invalidEmail: "Netfangið lítur ekki rétt út.",
  tryAgain: "Eitthvað fór úrskeiðis. Reyndu aftur.",
  privacyNote: "Netfangið er aðeins notað fyrir þennan póst.",
  plan: {
    cta: "Við förum",
    title: "Við förum",
    pick: "Veldu 1 til 5 viðburði og deildu planinu.",
    make: (n: number) => `Búa til plan (${n})`,
    max: "Mest 5 viðburðir í plani.",
    shareTitle: "Planið okkar",
    addAll: "Allt í dagatalið",
    made: "Planið er tilbúið. Deildu hlekknum.",
    empty: "Planið er tómt eða viðburðirnir liðnir.",
  },
  searchResults: "Viðburðir",
  map: "Á korti",
  list: "Listi",
};

type Dict = typeof is;

const en: Dict = {
  htmlLang: "en",
  locale: "en-GB",
  ogLocale: "en_GB",
  skip: "Skip to content",
  nav: { home: "Home", events: "Events", venues: "Venues", saved: "Saved", categories: "Categories", festivals: "Festivals", submit: "Submit an event" },
  mainMenu: "Main menu",
  menu: "Menu",
  footerNav: "Footer",
  homeAria: "home",
  searchLabel: "Search events",
  searchPlaceholder: "Search events, venues or artists",
  tagline: "Every event in Iceland in one place",
  mapCredit: "Category photos from Unsplash. Map data © OpenStreetMap.",
  allEvents: "All events",
  tonight: "Tonight",
  tomorrow: "Tomorrow",
  weekend: "This weekend",
  free: "Free",
  forKids: "For kids",
  seeAll: "See all",
  switchTo: "Íslenska",
  switchLabel: "Skipta yfir á íslensku",
  heroTitle: "What's on",
  heroSub: "Every event in Iceland in one place, from concerts to courses.",
  quickLinks: "Shortcuts",
  rails: {
    tonight: "Tonight",
    tonightTomorrow: "Tonight and tomorrow",
    nextDays: "Coming days",
    weekend: "This weekend",
    thisWeek: "This week",
    soon: "Coming up",
    newOnSale: "Just on sale",
    recentlyOnSale: "Recently on sale",
    popular: "Popular",
    highlights: "Big events coming up",
    editorsPicks: "Editor's picks",
    kids: "For kids",
    similar: "Similar events",
    festivals: "Festivals",
  },
  nothingTonight: "Nothing more on tonight.",
  seeTomorrow: "See what's on tomorrow",
  soldOut: "Sold out",
  onSaleFrom: (d: string) => `On sale ${d}`,
  newOnSale: "Just on sale",
  showings: (n: number) => `${n} ${n === 1 ? "showing" : "showings"}`,
  dates: (n: number) => `${n} ${n === 1 ? "date" : "dates"}`,
  eventsCount: (n: number) => (n === 0 ? "Nothing on" : `${n} ${n === 1 ? "event" : "events"}`),
  save: "Save",
  saved: "Saved",
  saveLabel: (t: string) => `Save ${t}`,
  unsaveLabel: (t: string) => `Remove ${t} from saved`,
  share: "Share",
  linkCopied: "Link copied",
  copyLink: "Copy the link",
  tickets: "Tickets",
  opensNewTab: "opens in a new tab",
  moreInfo: "More information",
  source: "Source",
  about: "About the event",
  datesTitle: "Dates",
  noDates: "No upcoming dates",
  noDatesSub: "The event is over or new dates have not been announced.",
  postponed: "Postponed",
  when: "When",
  where: "Where",
  organizer: "Organizer",
  moreHere: "More at this venue",
  openMap: "Open map",
  at: "at",
  today: "Today",
  tonightShort: "Tonight",
  tomorrowShort: "Tomorrow",
  priceFrom: (p: string) => `From ${p}`,
  kr: (n: string) => `ISK ${n}`,
  addToCalendar: "Add to calendar",
  subscribeCalendar: "Subscribe in your calendar",
  subscribeCalendarHint: "New events show up in Google or Apple Calendar automatically.",
  follow: "Follow",
  followTitle: (name: string) => `Get an email when something new from ${name} goes on sale`,
  email: "Email",
  emailPlaceholder: "you@example.com",
  followSent: "We sent you a confirmation email. Click the link to start following.",
  digestTitle: "The weekend, in your inbox",
  digestSub: "The best of the weekend, every Thursday. No ads, one-click unsubscribe.",
  region: "Region",
  regions: { hofudborgarsvaedid: "Capital region", akureyri: "Akureyri and the north", allt: "All of Iceland" },
  signUp: "Sign me up",
  digestSent: "Thanks! Confirm with the link we just sent you.",
  invalidEmail: "That email address doesn't look right.",
  tryAgain: "Something went wrong. Please try again.",
  privacyNote: "Your address is only used for this email.",
  plan: {
    cta: "We're going",
    title: "We're going",
    pick: "Pick 1 to 5 events and share the plan.",
    make: (n: number) => `Make a plan (${n})`,
    max: "At most 5 events in a plan.",
    shareTitle: "Our plan",
    addAll: "Add all to calendar",
    made: "Your plan is ready. Share the link.",
    empty: "This plan is empty or its events are over.",
  },
  searchResults: "Events",
  map: "Map",
  list: "List",
};

const DICTS: Record<Lang, Dict> = { is, en };
export const t = (lang: Lang): Dict => DICTS[lang];

/** Icelandic plural for counts: 1 sýning, 2 sýningar, 21 sýning. */
export function plural(n: number, one: string, many: string): string {
  return n % 10 === 1 && n % 100 !== 11 ? one : many;
}
