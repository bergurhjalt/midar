import { categoryDef, categoryLabel, inkFor, onInkFor } from "@/lib/categories";
import type { Lang } from "@/lib/i18n";
import { forLang } from "@/lib/say";
import { cn } from "../ui";

const DATE_LOCALE: Record<Lang, string> = { is: "is-IS", en: "en-GB", de: "de-DE", fr: "fr-FR", es: "es-ES", it: "it-IT", pl: "pl-PL", zh: "zh-Hans", ja: "ja-JP" };
const DAY = Object.fromEntries(Object.entries(DATE_LOCALE).map(([lang, locale]) => [lang, new Intl.DateTimeFormat(locale, { day: "numeric", timeZone: "UTC" })])) as Record<Lang, Intl.DateTimeFormat>;
const MONTH = Object.fromEntries(Object.entries(DATE_LOCALE).map(([lang, locale]) => [lang, new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" })])) as Record<Lang, Intl.DateTimeFormat>;
const WEEKDAY = Object.fromEntries(Object.entries(DATE_LOCALE).map(([lang, locale]) => [lang, new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" })])) as Record<Lang, Intl.DateTimeFormat>;

/**
 * The poster drawn when no real picture exists (DESIGN.md §6, "Generated poster"): the category ink
 * with a print pattern. HTML and CSS only, so it costs no request and is never mistaken for a photo.
 * Decorative (aria-hidden): the card's own text carries the title.
 *
 * - `title`: the name in plakat type (Archivo) and a serif italic line (town or venue). For cards whose
 *   only text is on the picture, and for places (restaurants, stays, halls) where the name is the point.
 * - `stamp`: the date stamp and the category, no title. For cards that print title, place and time
 *   under the picture, so the poster does not repeat them.
 * - `thumb`: under 80 px, the category ink and the day number only, so nothing is clipped.
 *
 * The stamp keeps clear of the top right, where cards put the save heart; `clearTop` does the same for a title.
 */
export function GeneratedPoster({
  title,
  line,
  category,
  lang = "is",
  size = "card",
  variant = "title",
  date,
  clearTop = false,
  className,
}: {
  title: string;
  /** Town, venue or date, in the serif accent (title variant). */
  line?: string | null;
  category: string | null | undefined;
  lang?: Lang;
  size?: "card" | "hero" | "tile";
  variant?: "title" | "stamp" | "thumb";
  /** The day the stamp and thumb variants print. */
  date?: Date | null;
  /** Keep the title out of the top 4rem, where a save heart sits on the card. */
  clearTop?: boolean;
  className?: string;
}) {
  const def = categoryDef(category);
  const ink = inkFor(category);
  const label = def ? categoryLabel(def, lang) : "";
  const style = { background: ink, color: onInkFor(category) };

  if (variant === "thumb") {
    return (
      <div aria-hidden className={cn("print absolute inset-0 grid place-items-center", className)} style={style}>
        {date ? <span className="plakat text-2xl tabular-nums leading-none">{forLang(lang, DAY).format(date)}</span> : def ? <def.icon className="size-6" strokeWidth={1.75} /> : null}
      </div>
    );
  }

  const spine = (
    <div className="flex w-7 shrink-0 items-end justify-center border-r border-current/25 pb-3 sm:w-8">
      <span className="spine font-sans text-[10px] font-semibold uppercase tracking-[0.2em]">{label}</span>
    </div>
  );

  if (variant === "stamp") {
    return (
      <div aria-hidden className={cn("print absolute inset-0 flex overflow-hidden", className)} style={style}>
        {spine}
        <div className="flex min-w-0 flex-1 flex-col justify-end gap-1 p-3 pe-12 pt-16 sm:p-4 sm:pe-14 sm:pt-16">
          {date ? (
            <>
              <p className="max-w-full break-words font-serif text-[13px] italic leading-tight first-letter:uppercase">{forLang(lang, WEEKDAY).format(date)}</p>
              <p className="plakat text-5xl tabular-nums leading-none sm:text-6xl">{forLang(lang, DAY).format(date)}</p>
              <p className="plakat text-xl leading-none">{forLang(lang, MONTH).format(date).replace(/\.$/, "")}</p>
            </>
          ) : (
            <>
              {def ? <def.icon className="size-9" strokeWidth={1.5} /> : null}
              <p className="plakat text-2xl leading-tight hyphens-auto" lang={lang}>
                {label}
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  const words = title.trim().split(/\s+/);
  const longest = Math.max(...words.map((w) => w.length), 1);
  // Size the title by its length and its longest word so "Höfuðborgarsvæðið" still fits.
  const scale = size === "hero" ? 1.6 : size === "tile" ? 0.7 : 1;
  // No ellipsis on a title: a long one gets smaller type instead of being cut.
  const base = title.length > 80 ? 0.8 : title.length > 48 ? 0.95 : title.length > 28 ? 1.3 : title.length > 14 ? 1.6 : 2.1;
  // Keep the longest word inside a narrow card. Words are not split unless the browser hyphenates.
  const fontSize = `${Math.min(base, 9.5 / Math.max(longest, 6)) * scale}rem`;
  return (
    <div aria-hidden className={cn("print absolute inset-0 flex overflow-hidden", className)} style={style}>
      {spine}
      <div className={cn("flex min-w-0 flex-1 flex-col justify-end gap-2 p-3 sm:p-4", clearTop && "pt-16 sm:pt-16")}>
        <p className="plakat text-balance" style={{ fontSize, lineHeight: 1.08 }} lang={lang}>
          {title}
        </p>
        {line ? <p className="eyebrow break-words text-[0.95rem]">{line}</p> : null}
      </div>
    </div>
  );
}
