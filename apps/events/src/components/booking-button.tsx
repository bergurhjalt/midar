import type { BookingAction } from "@/lib/booking";
import type { Lang } from "@/lib/i18n";
import { ExternalLink } from "./external-link";
import { buttonClass, cn } from "./ui";

/**
 * Book, call or visit. `primary` (red) is the one main action of a restaurant page; cards and lists
 * use `quiet` so a page of places is not a wall of red buttons.
 */
export function BookingButton({ action, lang, className, variant = "primary" }: { action: BookingAction | null; lang: Lang; className?: string; variant?: "primary" | "quiet" }) {
  if (!action) return null;
  const label = lang === "en" ? action.labelEn : action.labelIs;
  const classes = cn(buttonClass(variant === "primary" ? "primary" : "secondary", "md"), "px-5", className);
  if (action.href.startsWith("http")) {
    return (
      <ExternalLink href={action.href} lang={lang} newTab={action.kind === "book"} className={classes}>
        {label}
      </ExternalLink>
    );
  }
  return (
    <a className={classes} href={action.href}>
      {label}
    </a>
  );
}
