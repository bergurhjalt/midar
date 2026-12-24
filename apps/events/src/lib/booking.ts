import type { Restaurant } from "./restaurants";
import type { Lang } from "./i18n";
import { say } from "./say";

export type BookingAction = {
  kind: "book" | "call" | "website";
  href: string;
  labelIs: string;
  labelEn: string;
};

const BOOKING_PATH = /\/(book|booking|reserve|reservation|panta|bord|borð)(\/|$|\?)/i;

/** A booking link only when the stored website is itself a booking page or a Dineout page. */
export function bookingUrl(website: string): string | null {
  try {
    const url = new URL(website);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    const host = url.hostname.replace(/^www\./, "");
    if (host === "dineout.is" || host.endsWith(".dineout.is") || host === "noona.is" || host.endsWith(".noona.is")) return url.toString();
    if (BOOKING_PATH.test(url.pathname)) return url.toString();
    return null;
  } catch {
    return null;
  }
}

/** Host of a URL without "www.", or null when the URL does not parse (it must never throw while rendering). */
function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export function bookingProviderOf(place: Pick<Restaurant, "website" | "bookingUrl" | "bookingProvider">): "dineout" | "noona" | null {
  if (place.bookingProvider === "dineout" || place.bookingProvider === "noona") return place.bookingProvider;
  const href = place.bookingUrl || place.website;
  const host = href ? hostOf(href) : null;
  if (!host) return null;
  if (host === "dineout.is" || host.endsWith(".dineout.is")) return "dineout";
  if (host === "noona.is" || host.endsWith(".noona.is")) return "noona";
  return null;
}

export function bookingProviderName(provider: "dineout" | "noona" | null): string | null {
  if (provider === "dineout") return "Dineout";
  if (provider === "noona") return "Noona";
  return null;
}

/** Small line under the booking button: "hjá Dineout" / "via Dineout". */
export function bookingProviderLine(provider: "dineout" | "noona" | null, lang: Lang): string | null {
  const name = bookingProviderName(provider);
  if (!name) return null;
  return say(lang, "hjá {name}", "via {name}", { name });
}

/**
 * Primary restaurant action. Never a dead button. A booking URL that does not parse is ignored and
 * the phone or the website is offered instead.
 * ARVO is used only when the caller already has a real ARVO booking URL for that vendor.
 */
export function bookingAction(place: Pick<Restaurant, "website" | "phone" | "bookingUrl" | "bookingProvider">, arvoBookingUrl?: string | null): BookingAction | null {
  const stored = place.bookingUrl?.startsWith("https://") ? place.bookingUrl : null;
  // ARVO first, then the stored booking page, then a website that is itself a booking page; the first that parses wins.
  const book = [arvoBookingUrl?.startsWith("https://") ? arvoBookingUrl : null, stored, bookingUrl(place.website)].find((u): u is string => Boolean(u && hostOf(u)));
  const host = book ? hostOf(book) : null;
  if (book && host) {
    return { kind: "book", href: book, labelIs: "Panta borð", labelEn: "Book a table" };
  }
  const phone = place.phone?.trim();
  if (phone) return { kind: "call", href: `tel:${phone.replace(/\s+/g, "")}`, labelIs: "Hringja", labelEn: "Call" };
  if (place.website && hostOf(place.website) && /^https?:\/\//i.test(place.website)) return { kind: "website", href: place.website, labelIs: "Vefsíða", labelEn: "Website" };
  return null;
}
