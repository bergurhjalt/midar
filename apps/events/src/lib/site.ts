import { resolveSiteUrl } from "./site-url";

export const SITE_NAME = "miðar";
export const SITE_TAGLINE = "Allir viðburðir á Íslandi á einum stað";
export const SITE_DESCRIPTION =
  "Tónleikar, uppistand, leikhús, íþróttir, sýningar, námskeið og allt hitt. Finndu hvað er að gerast í kvöld, um helgina og næstu vikur.";

/** Public origin. Never localhost on Vercel: see resolveSiteUrl(). */
export const SITE_URL = resolveSiteUrl();

export const absoluteUrl = (path: string) => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

export const DEVICE_COOKIE = "midar_device";
