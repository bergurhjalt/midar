import type { Restaurant } from "./restaurants";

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

/**
 * Primary restaurant action. Never a dead button.
 * ARVO is used only when the caller already has a real ARVO booking URL for that vendor.
 */
export function bookingAction(place: Pick<Restaurant, "website" | "phone" | "bookingUrl" | "bookingProvider">, arvoBookingUrl?: string | null): BookingAction | null {
  const stored = place.bookingUrl?.startsWith("https://") ? place.bookingUrl : null;
  const book = arvoBookingUrl?.startsWith("https://") ? arvoBookingUrl : stored ?? bookingUrl(place.website);
  if (book) {
    const host = new URL(book).hostname.replace(/^www\./, "");
    const provider = place.bookingProvider ?? (host === "dineout.is" || host.endsWith(".dineout.is") ? "dineout" : host === "noona.is" || host.endsWith(".noona.is") ? "noona" : null);
    const label = provider === "dineout" ? { labelIs: "Skoða laus borð hjá Dineout", labelEn: "Check table availability on Dineout" } : provider === "noona" ? { labelIs: "Skoða laus borð hjá Noona", labelEn: "Check table availability on Noona" } : { labelIs: "Bóka borð", labelEn: "Book a table" };
    return { kind: "book", href: book, ...label };
  }
  const phone = place.phone?.trim();
  if (phone) return { kind: "call", href: `tel:${phone.replace(/\s+/g, "")}`, labelIs: "Hringja", labelEn: "Call" };
  if (place.website?.startsWith("http")) return { kind: "website", href: place.website, labelIs: "Vefsíða", labelEn: "Website" };
  return null;
}
