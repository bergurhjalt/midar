import { CalendarCheck, ExternalLink as ExternalIcon, Phone } from "lucide-react";
import type { BookingAction } from "@/lib/booking";
import { bookingProviderLine, bookingProviderName } from "@/lib/booking";
import type { Lang } from "@/lib/i18n";
import { ExternalLink } from "./external-link";
import { LocationChooser } from "./location-chooser";
import { buttonClass, cn } from "./ui";

export type BookingChoice = { label: string; href: string };

function visibleLabel(action: BookingAction, lang: Lang): string {
  return lang === "en" ? action.labelEn : action.labelIs;
}

function accessibleName(action: BookingAction, lang: Lang, placeName?: string, provider?: "dineout" | "noona" | null): string {
  const label = visibleLabel(action, lang);
  const providerName = bookingProviderName(provider ?? null);
  if (action.kind === "book" && placeName) {
    if (lang === "en") return `${label} at ${placeName}${providerName ? ` on ${providerName}` : ""} (opens in a new tab)`;
    return `${label} hjá ${placeName}${providerName ? ` á ${providerName}` : ""} (opnast í nýjum flipa)`;
  }
  if (action.href.startsWith("http")) {
    return lang === "en" ? `${label} (opens in a new tab)` : `${label} (opnast í nýjum flipa)`;
  }
  return label;
}

/**
 * Book, call or visit. Online booking is the one red action. Call and website stay outlined,
 * so red always means a table can be booked online.
 */
export function BookingButton({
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
  /** Separate booking URLs. A location count alone does not open a chooser. */
  locationChoices?: BookingChoice[] | null;
  showProvider?: boolean;
}) {
  if (!action) return null;
  const label = visibleLabel(action, lang);
  const aria = accessibleName(action, lang, placeName, provider);
  const variant = action.kind === "book" ? "book" : "call";
  const classes = cn(buttonClass(variant, size), size === "lg" ? "px-6" : "min-w-[136px] px-5", className);
  const icon =
    action.kind === "book" ? (
      <CalendarCheck aria-hidden className="size-5" strokeWidth={1.75} />
    ) : action.kind === "call" ? (
      <Phone aria-hidden className="size-5" strokeWidth={1.75} />
    ) : (
      <ExternalIcon aria-hidden className="size-4" strokeWidth={1.75} />
    );
  const providerLine = showProvider && action.kind === "book" ? bookingProviderLine(provider, lang) : null;
  const choices = (locationChoices ?? []).filter((choice) => choice.href.startsWith("https://") && choice.label.trim());
  const distinct = new Set(choices.map((choice) => choice.href));
  const multi = action.kind === "book" && distinct.size > 1 && placeName;

  const control = multi ? (
    <LocationChooser lang={lang} placeName={placeName} choices={choices} size={size} className={className} ariaLabel={aria} />
  ) : action.href.startsWith("http") ? (
    <ExternalLink href={action.href} lang={lang} newTab={action.kind === "book" || action.kind === "website"} className={classes} aria-label={aria}>
      {icon}
      {label}
    </ExternalLink>
  ) : (
    <a className={classes} href={action.href} aria-label={aria}>
      {icon}
      {label}
    </a>
  );

  if (!providerLine) return control;
  return (
    <span className="inline-flex min-w-0 flex-col items-start gap-1">
      {control}
      <span className="text-xs leading-4 text-ink-3">{providerLine}</span>
    </span>
  );
}
