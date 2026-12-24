/** English URL segments for the Icelandic public paths. The app routes stay Icelandic internally. */
export const EN_SEGMENT: Record<string, string> = {
  vidburdir: "events",
  flokkar: "categories",
  bio: "cinema",
  ithrottir: "sports",
  leikhus: "theatre",
  stadir: "venues",
  hatidir: "festivals",
  "senda-inn": "submit",
  spjall: "chat",
  hugmyndir: "ideas",
  "matur-og-drykkur": "food-and-drink",
  gisting: "stays",
  salir: "halls",
  gjafabref: "gift-cards",
  leit: "search",
  tonlist: "music",
  uppistand: "comedy",
  "fyrir-born": "for-kids",
  syningar: "exhibitions",
  naeturlif: "nightlife",
  namskeid: "courses",
  truarlegt: "church",
  vistad: "saved",
  askrift: "subscription",
  "vid-forum": "we-are-going",
  personuvernd: "privacy",
  "kvoldid-thitt": "your-evening",
  "sidasti-sens": "last-chance",
};

const IS_SEGMENT = Object.fromEntries(Object.entries(EN_SEGMENT).map(([is, en]) => [en, is]));

function split(href: string): { path: string; query: string } {
  const q = href.indexOf("?");
  return q === -1 ? { path: href, query: "" } : { path: href.slice(0, q), query: href.slice(q) };
}

/** "/matur-og-drykkur/x" → "/food-and-drink/x". Unknown segments stay as they are. */
export function toEnglishPath(href: string): string {
  const { path, query } = split(href);
  const parts = path.split("/");
  if (parts[1] && EN_SEGMENT[parts[1]]) parts[1] = EN_SEGMENT[parts[1]]!;
  return `${parts.join("/")}${query}`;
}

/** "/food-and-drink/x" → "/matur-og-drykkur/x". */
export function toIcelandicPath(href: string): string {
  const { path, query } = split(href);
  const parts = path.split("/");
  if (parts[1] && IS_SEGMENT[parts[1]]) parts[1] = IS_SEGMENT[parts[1]]!;
  return `${parts.join("/")}${query}`;
}

/** Old English URLs that still use the Icelandic slug, including nested pages. */
export function oldEnglishPath(pathname: string): string | null {
  if (pathname !== "/en" && !pathname.startsWith("/en/")) return null;
  const rest = pathname === "/en" ? "/" : pathname.slice(3);
  const next = toEnglishPath(rest);
  return next === rest ? null : `/en${next === "/" ? "" : next}`;
}
