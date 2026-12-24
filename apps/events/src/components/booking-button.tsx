import { CalendarCheck, ExternalLink as ExternalIcon, Phone } from "lucide-react";
import type { BookingAction } from "@/lib/booking";
import { bookingProviderLine, bookingProviderName } from "@/lib/booking";
import type { Lang } from "@/lib/i18n";
import { ExternalLink } from "./external-link";
import { LocationChooser } from "./location-chooser";
import { buttonClass, cn } from "./ui";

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
  locationCount = null,
  showProvider = false,
}: {
  action: BookingAction | null;
  lang: Lang;
  className?: string;
  size?: "md" | "lg";
  placeName?: string;
  provider?: "dineout" | "noona" | null;
  locationCount?: number | null;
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
  const multi = action.kind === "book" && (locationCount ?? 0) > 1 && placeName;

  const control = multi ? (
    <LocationChooser href={action.href} lang={lang} placeName={placeName} count={locationCount!} provider={bookingProviderName(provider)} size={size} className={className} ariaLabel={aria} />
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
