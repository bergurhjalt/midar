import { CalendarCheck, ExternalLink as ExternalIcon, Phone } from "lucide-react";
import type { BookingAction } from "@/lib/booking";
import { bookingProviderLine, bookingProviderName } from "@/lib/booking";
import type { Lang } from "@/lib/i18n";
import { say } from "@/lib/say";
import { ExternalLink } from "./external-link";
import { buttonClass, cn } from "./ui";

export type BookingChoice = { label: string; href: string };

function visibleLabel(action: BookingAction, lang: Lang): string {
  return say(lang, action.labelIs, action.labelEn);
}

function accessibleName(action: BookingAction, lang: Lang, placeName?: string, provider?: "dineout" | "noona" | null): string {
  const label = visibleLabel(action, lang);
  const providerName = bookingProviderName(provider ?? null);
  const tab = say(lang, "opnast í nýjum flipa", "opens in a new tab");
  if (action.kind === "book" && placeName) {
    const at = say(lang, "hjá {name}", "at {name}", { name: placeName });
    const on = providerName ? ` ${say(lang, "á {name}", "on {name}", { name: providerName })}` : "";
    return `${label} ${at}${on} (${tab})`;
  }
  if (action.href.startsWith("http")) return `${label} (${tab})`;
  return label;
}

/**
 * Book, call or visit. A phone-only place uses the red call action. A website stays outlined.
 */
export function BookingButton({
  action,
  lang,
  className,
  size = "md",
  placeName,
  provider = null,
  showProvider = false,
}: {
  action: BookingAction | null;
  lang: Lang;
  className?: string;
  size?: "md" | "lg";
  placeName?: string;
  provider?: "dineout" | "noona" | null;
  showProvider?: boolean;
}) {
  if (!action) return null;
  const label = visibleLabel(action, lang);
  const aria = accessibleName(action, lang, placeName, provider);
  const variant = action.kind === "website" ? "call" : "book";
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
  const control = action.href.startsWith("http") ? (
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
