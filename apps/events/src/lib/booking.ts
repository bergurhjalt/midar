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
    if (host === "dineout.is" || host.endsWith(".dineout.is")) return url.toString();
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
export function bookingAction(place: Pick<Restaurant, "website" | "phone" | "bookingUrl">, arvoBookingUrl?: string | null): BookingAction | null {
  const stored = place.bookingUrl?.startsWith("https://") ? place.bookingUrl : null;
  const book = arvoBookingUrl?.startsWith("https://") ? arvoBookingUrl : stored ?? bookingUrl(place.website);
  if (book) return { kind: "book", href: book, labelIs: "Bóka borð", labelEn: "Book a table" };
  const phone = place.phone?.trim();
  if (phone) return { kind: "call", href: `tel:${phone.replace(/\s+/g, "")}`, labelIs: "Hringja", labelEn: "Call" };
  if (place.website?.startsWith("http")) return { kind: "website", href: place.website, labelIs: "Vefsíða", labelEn: "Website" };
  return null;
}
