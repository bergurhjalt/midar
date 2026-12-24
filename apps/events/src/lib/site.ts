import { resolveSiteUrl } from "./site-url";

export const SITE_NAME = "miðar";
export const SITE_TAGLINE = "Allir viðburðir á Íslandi á einum stað";
export const SITE_DESCRIPTION =
  "Tónleikar, uppistand, leikhús, íþróttir, sýningar, námskeið og allt hitt. Finndu hvað er að gerast í kvöld, um helgina og næstu vikur.";

/** The default title and description per language, for pages that set none (and the 404). */
export const SITE_DEFAULTS = {
  is: { title: `${SITE_NAME} · Allir viðburðir á Íslandi`, description: SITE_DESCRIPTION },
  en: {
    title: `${SITE_NAME} · Every event in Iceland`,
    description: "Concerts, comedy, theatre, sport, exhibitions, courses and everything else. Find out what is on tonight, this weekend and in the coming weeks.",
  },
} as const;

/** Public origin. Never localhost on Vercel: see resolveSiteUrl(). */
export const SITE_URL = resolveSiteUrl();

export const absoluteUrl = (path: string) => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

export const DEVICE_COOKIE = "midar_device";
