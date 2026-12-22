import { categoryDef, inkFor, onInkFor } from "@/lib/categories";
import type { Lang } from "@/lib/i18n";
import { cn } from "../ui";

/**
 * The poster drawn when no real picture exists (DESIGN.md §6, "Generated poster"): the category
 * ink with a print pattern, the title typeset in plakat type, a serif line for venue and date,
 * and the category word along the left edge. HTML and CSS only, so it costs no request and is
 * never mistaken for a photo. Decorative: the card's text already carries the title.
 */
export function GeneratedPoster({
  title,
  line,
  category,
  lang = "is",
  size = "card",
  className,
}: {
  title: string;
  /** Venue and date, in the serif accent. */
  line?: string | null;
  category: string | null | undefined;
  lang?: Lang;
  size?: "card" | "hero" | "tile";
  className?: string;
}) {
  const def = categoryDef(category);
  const ink = inkFor(category);
  const words = title.trim().split(/\s+/);
  const longest = Math.max(...words.map((w) => w.length), 1);
  // Size the title by its length and its longest word so "Höfuðborgarsvæðið" still fits.
  const scale = size === "hero" ? 1.6 : size === "tile" ? 0.7 : 1;
  // No ellipsis on a title: a long one gets smaller type instead of being cut.
  const base = title.length > 80 ? 0.8 : title.length > 48 ? 0.95 : title.length > 28 ? 1.3 : title.length > 14 ? 1.6 : 2.1;
  // Keep the longest word inside a narrow card. Words are not split unless the browser hyphenates.
  const fontSize = `${Math.min(base, 9.5 / Math.max(longest, 6)) * scale}rem`;
  return (
    <div
      aria-hidden
      className={cn("print absolute inset-0 flex overflow-hidden", className)}
      style={{ background: ink, color: onInkFor(category) }}
    >
      <div className="flex w-7 shrink-0 items-end justify-center border-r border-current/25 pb-3 sm:w-8">
        <span className="spine font-sans text-[10px] font-semibold uppercase tracking-[0.2em]">{def ? (lang === "en" ? def.nameEn : def.name) : ""}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-end gap-2 p-3 sm:p-4">
        <p className="plakat hyphens-none text-balance [overflow-wrap:normal] [word-break:normal]" style={{ fontSize, lineHeight: 1.08 }} lang={lang}>
          {title}
        </p>
        {line ? <p className="eyebrow text-[0.95rem]">{line}</p> : null}
      </div>
    </div>
  );
}
