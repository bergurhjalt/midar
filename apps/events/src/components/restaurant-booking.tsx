import { MapPin, Phone } from "lucide-react";
import type { BookingAction } from "@/lib/booking";
import { bookingProviderLine, bookingProviderName } from "@/lib/booking";
import type { Lang } from "@/lib/i18n";
import { BookingActionButton } from "./booking-action";
import { ExternalLink } from "./external-link";
import { buttonClass, cn } from "./ui";
import { say } from "@/lib/say";

function panelTitle(name: string, lang: Lang, kind: BookingAction["kind"] | null): string {
  if (kind === "call") return say(lang, "Hringja í {name}", "Call {name}", { name });
  if (kind === "website") return say(lang, "Vefsíða {name}", "{name} website", { name });
  return say(lang, "Pantaðu borð hjá {name}", "Book a table at {name}", { name });
}

function finePrint(action: BookingAction | null, lang: Lang, provider: "dineout" | "noona" | null): string | null {
  if (!action) return null;
  if (action.kind === "book") {
    const name = bookingProviderName(provider);
    if (name) return say(lang, "Opnar bókunarsíðu hjá {name}. miðar tekur ekki frá borð.", "Opens the booking page on {name}. miðar does not hold tables.", { name });
    return say(lang, "Opnar bókunarsíðu. miðar tekur ekki frá borð.", "Opens the booking page. miðar does not hold tables.");
  }
  if (action.kind === "call") return say(lang, "Þessi staður tekur ekki við bókun á netinu. Hringdu til að spyrja um borð.", "This place has no online booking. Call to ask for a table.");
  return say(lang, "Þessi staður tekur ekki við bókun á netinu. Vefsíðan er næsta skref.", "This place has no online booking. The website is the next step.");
}

export function RestaurantBookingPanel({
  name,
  action,
  lang,
  provider,
  locationChoices,
  phone,
  website,
  address,
}: {
  name: string;
  action: BookingAction | null;
  lang: Lang;
  provider: "dineout" | "noona" | null;
  locationChoices: { label: string; href: string }[];
  phone: string | null;
  website: string | null;
  address: string | null;
}) {
  const titleId = "bordapontun";
  const showCall = Boolean(phone) && action?.kind !== "call";
  const showSite = Boolean(website) && action?.kind !== "website" && action?.kind !== "book";
  return (
    <aside aria-labelledby={titleId} className="rounded-md border border-line bg-paper-2 p-6 shadow-[var(--shadow-pin)] sm:sticky sm:top-[120px]">
      <p className="font-serif text-[18px] italic leading-[22px] text-ink-2">{say(lang, "Borðapöntun", "Table booking")}</p>
      <h2 id={titleId} className="display mt-1 text-[28px] leading-8">
        {panelTitle(name, lang, action?.kind ?? null)}
      </h2>
      {action ? (
        <div className="mt-4">
          <BookingActionButton action={action} lang={lang} size="lg" className="w-full" placeName={name} provider={provider} locationChoices={locationChoices} />
        </div>
      ) : (
        <p className="mt-4 text-sm text-ink-2">{say(lang, "Enginn bókunarhlekkur, símanúmer eða vefsíða er skráð fyrir þennan stað.", "No booking link, phone number or website is stored for this place.")}</p>
      )}
      {finePrint(action, lang, provider) ? <p className="mt-3 text-[13px] leading-[18px] text-ink-2">{finePrint(action, lang, provider)}</p> : null}
      {showCall || showSite ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {showCall ? (
            <a href={`tel:${phone!.replace(/\s+/g, "")}`} className={cn(buttonClass("call", "md"), "px-4")}>
              <Phone aria-hidden className="size-5" strokeWidth={1.75} />
              {say(lang, "Hringja", "Call")}
            </a>
          ) : null}
          {showSite ? (
            <ExternalLink href={website!} lang={lang} className={cn(buttonClass("call", "md"), "px-4")}>
              {say(lang, "Vefsíða", "Website")}
            </ExternalLink>
          ) : null}
        </div>
      ) : null}
      {address ? (
        <>
          <hr className="mt-5 border-line" />
          <p className="mt-4 flex items-start gap-2 text-sm text-ink-2">
            <MapPin aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.75} />
            <span className="break-words">{address}</span>
          </p>
        </>
      ) : null}
    </aside>
  );
}

/** Phone booking bar: visible from the first screen, named, sitting above the bottom nav. Last in DOM so it follows the main content. */
export function RestaurantBookingBar({
  name,
  action,
  lang,
  provider,
  locationChoices,
  phone,
}: {
  name: string;
  action: BookingAction;
  lang: Lang;
  provider: "dineout" | "noona" | null;
  locationChoices: { label: string; href: string }[];
  phone: string | null;
}) {
  const providerLine = bookingProviderLine(provider, lang);
  const sub =
    action.kind === "book"
      ? providerLine
        ? `${say(lang, "Borðapöntun", "Table booking")} ${providerLine}`
        : say(lang, "Borðapöntun", "Table booking")
      : action.kind === "call"
        ? phone
        : say(lang, "Vefsíða staðarins", "Restaurant website");
  return (
    <div
      data-restaurant-bar=""
      role="region"
      aria-label={say(lang, "Borðapöntun hjá {name}", "Table booking at {name}", { name })}
      className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-line-strong bg-paper px-4 py-3 sm:hidden"
      style={{ minHeight: "var(--book-bar-h)" }}
    >
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold leading-[18px]">{name}</p>
          {sub ? <p className="break-words text-[13px] leading-4 text-ink-2">{sub}</p> : null}
        </div>
        <BookingActionButton action={action} lang={lang} size="lg" className="min-w-[168px] shrink-0" placeName={name} provider={provider} locationChoices={locationChoices} />
      </div>
    </div>
  );
}
