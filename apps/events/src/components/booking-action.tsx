import type { BookingAction } from "@/lib/booking";
import { bookingProviderName } from "@/lib/booking";
import type { Lang } from "@/lib/i18n";
import { say } from "@/lib/say";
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
    const label = say(lang, action.labelIs, action.labelEn);
    const providerName = bookingProviderName(provider);
    const tab = say(lang, "opnast í nýjum flipa", "opens in a new tab");
    const at = say(lang, "hjá {name}", "at {name}", { name: placeName });
    const on = providerName ? ` ${say(lang, "á {name}", "on {name}", { name: providerName })}` : "";
    const aria = `${label} ${at}${on} (${tab})`;
    return <LocationChooser lang={lang} placeName={placeName} choices={choices} size={size} className={className} ariaLabel={aria} />;
  }
  return <BookingButton action={action} lang={lang} className={className} size={size} placeName={placeName} provider={provider} showProvider={showProvider} />;
}
