import { t, type Lang } from "@/lib/i18n";
import { cn } from "../ui";

/** The language cuts of one film card: "Ísl. tal", "Enskt tal". Ink on paper, AA in both themes. */
export function CutBadges({ cuts, lang, className }: { cuts: readonly ("is" | "en" | "orig")[] | undefined; lang: Lang; className?: string }) {
  if (!cuts?.length) return null;
  const order = (["is", "en", "orig"] as const).filter((cut) => cuts.includes(cut));
  return (
    <span className={cn("flex flex-wrap gap-1", className)}>
      {order.map((cut) => (
        <span key={cut} className="rounded-xs bg-paper px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-ink">
          {t(lang).film.cuts[cut]}
        </span>
      ))}
    </span>
  );
}
