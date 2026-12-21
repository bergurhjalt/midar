import type { BookingAction } from "@/lib/booking";
import type { Lang } from "@/lib/i18n";

export function BookingButton({ action, lang, className }: { action: BookingAction | null; lang: Lang; className?: string }) {
  if (!action) return null;
  const label = lang === "en" ? action.labelEn : action.labelIs;
  return (
    <a
      className={`inline-flex h-12 items-center justify-center rounded-sm bg-red px-5 font-semibold text-red-ink ${className ?? ""}`}
      href={action.href}
      target={action.kind === "book" ? "_blank" : undefined}
      rel={action.href.startsWith("http") ? "noopener noreferrer" : undefined}
    >
      {label}
    </a>
  );
}
