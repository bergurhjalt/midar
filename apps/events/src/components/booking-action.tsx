import type { BookingAction } from "@/lib/booking";
import { bookingProviderName } from "@/lib/booking";
import type { Lang } from "@/lib/i18n";
import { BookingButton, type BookingChoice } from "./booking-button";
import { LocationChooser } from "./location-chooser";

/** Uses the location chooser only when each location has its own booking URL. */
export function BookingActionButton({
  action,
  lang,
  className,
  size = "md",
  placeName,
  provider = null,
  locationChoices = null,
  showProvider = false,
}: {
  action: BookingAction | null;
  lang: Lang;
  className?: string;
  size?: "md" | "lg";
  placeName?: string;
  provider?: "dineout" | "noona" | null;
  locationChoices?: BookingChoice[] | null;
  showProvider?: boolean;
}) {
  const choices = (locationChoices ?? []).filter((choice) => choice.href.startsWith("https://") && choice.label.trim());
  const distinct = new Set(choices.map((choice) => choice.href));
  if (action?.kind === "book" && distinct.size > 1 && placeName) {
    const label = lang === "en" ? action.labelEn : action.labelIs;
    const providerName = bookingProviderName(provider);
    const aria = lang === "en" ? `${label} at ${placeName}${providerName ? ` on ${providerName}` : ""} (opens in a new tab)` : `${label} hjá ${placeName}${providerName ? ` á ${providerName}` : ""} (opnast í nýjum flipa)`;
    return <LocationChooser lang={lang} placeName={placeName} choices={choices} size={size} className={className} ariaLabel={aria} />;
  }
  return <BookingButton action={action} lang={lang} className={className} size={size} placeName={placeName} provider={provider} showProvider={showProvider} />;
}
