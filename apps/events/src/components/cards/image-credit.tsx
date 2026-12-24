import type { Lang } from "@/lib/locale";
import { cn } from "../ui";
import { say } from "@/lib/say";

/**
 * "Mynd: <source>" / "Photo: <source>". `overlay` sits on the picture on a dark backing, so it reads
 * on a white poster too (white on black/65 is above 7:1). `caption` goes under a detail page's main
 * picture as small ink-2 text. `prefix` replaces the word, e.g. "Mynd af staðnum: ".
 */
export function ImageCredit({ text, lang, variant = "overlay", href, prefix, className }: { text: string | null | undefined; lang: Lang; variant?: "overlay" | "caption"; href?: string | null; prefix?: string; className?: string }) {
  if (!text) return null;
  const word = prefix ?? (say(lang, "Mynd: ", "Photo: "));
  const body = href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
      {text}
      <span className="sr-only"> {say(lang, "(opnast í nýjum flipa)", "(opens in a new tab)")}</span>
    </a>
  ) : (
    text
  );
  if (variant === "caption") {
    return (
      <p data-credit className={cn("mt-2 text-xs text-ink-2", className)}>
        {word}
        {body}
      </p>
    );
  }
  return (
    <p data-credit className={cn("pointer-events-none absolute bottom-1.5 left-1.5 z-10 max-w-[calc(100%-0.75rem)] break-words rounded-xs bg-black/65 px-1.5 py-0.5 text-[11px] leading-tight text-white", className)}>
      {word}
      {body}
    </p>
  );
}
