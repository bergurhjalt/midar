import { ArrowRight } from "lucide-react";
import { Link } from "../lang";
import type { ComponentPropsWithoutRef, CSSProperties, ReactNode } from "react";
import { textInk } from "@/lib/ink";

/* Plakat primitives. Tokens live in app/globals.css (DESIGN.md); everything here uses them via Tailwind. */

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export function Container({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return <div className={cn("mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8", className)} {...props} />;
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "ink" | "book" | "call";
const buttonBase =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-sm font-semibold transition-colors duration-150 disabled:pointer-events-none disabled:bg-paper-3 disabled:text-ink-2 disabled:opacity-100";
const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-red text-red-ink hover:brightness-95",
  book: "bg-book text-book-ink hover:bg-book-hover active:bg-book-active",
  call: "border-[1.5px] border-ink bg-transparent text-ink hover:bg-paper-2",
  ink: "bg-ink text-paper hover:opacity-90",
  secondary: "bg-paper-2 text-ink border border-line-strong hover:bg-paper-3",
  ghost: "text-ink hover:bg-paper-2",
};
const buttonSizes = { sm: "min-h-12 px-3 text-sm", md: "min-h-12 px-4 text-base", lg: "min-h-14 px-6 text-[17px] leading-[22px]" };

export function buttonClass(variant: ButtonVariant = "primary", size: keyof typeof buttonSizes = "md", className?: string) {
  return cn(buttonBase, buttonVariants[variant], buttonSizes[size], className);
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentPropsWithoutRef<"button"> & { variant?: ButtonVariant; size?: keyof typeof buttonSizes }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentPropsWithoutRef<typeof Link> & { variant?: ButtonVariant; size?: keyof typeof buttonSizes }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

type BadgeTone = "neutral" | "accent" | "solid" | "success" | "ink";
const badgeTones: Record<BadgeTone, string> = {
  neutral: "bg-paper-3 text-ink",
  accent: "bg-red text-red-ink",
  solid: "bg-ink text-paper",
  ink: "bg-ink text-paper",
  success: "bg-paper-3 text-ok",
};

/** Small rectangular tag (DESIGN.md §4: no pills). */
export function Badge({ tone = "neutral", className, ...props }: ComponentPropsWithoutRef<"span"> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn("inline-flex items-center rounded-xs px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide", badgeTones[tone], className)}
      {...props}
    />
  );
}

/** Filter/quick chip. Renders a link; `active` marks the current filter. `ink` colours the active state. */
export function Chip({
  active = false,
  ink,
  className,
  style,
  ...props
}: ComponentPropsWithoutRef<typeof Link> & { active?: boolean; ink?: string }) {
  // The text colour comes from --on-cat, which follows both the OS preference and data-theme (the dark: variant only sees data-theme).
  const s: CSSProperties | undefined = active && ink ? { ...style, background: ink, borderColor: ink, color: ink === "var(--cat-uppistand)" ? "var(--on-cat-uppistand)" : "var(--on-cat)" } : style;
  return (
    <Link
      aria-current={active ? "true" : undefined}
      style={s}
      className={cn(
        "inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-sm border px-3 text-sm font-medium transition-colors duration-150",
        active ? "border-ink bg-ink text-paper" : "border-line-strong bg-paper-2 text-ink hover:bg-paper-3",
        className,
      )}
      {...props}
    />
  );
}

/** Section title in display type with an optional rule in a category ink and a "see all" link. */
export function SectionHeader({
  title,
  href,
  linkLabel = "Sjá allt",
  id,
  ink,
  eyebrow,
  className,
}: {
  title: string;
  href?: string;
  linkLabel?: string;
  id?: string;
  ink?: string;
  eyebrow?: string;
  className?: string;
}) {
  return (
    <div className={cn("mb-5 flex items-end justify-between gap-4 border-b-2 pb-2", className)} style={{ borderColor: ink ?? "var(--ink)" }}>
      <div>
        {eyebrow ? <p className="eyebrow text-ink-2">{eyebrow}</p> : null}
        <h2 id={id} className="plakat text-2xl sm:text-3xl">
          {title}
        </h2>
      </div>
      {href ? (
        <Link href={href} className="inline-flex h-12 shrink-0 items-center gap-1 pb-0.5 text-sm font-semibold underline-offset-4 hover:underline">
          {linkLabel}
          <ArrowRight aria-hidden className="size-4" />
          <span className="sr-only">: {title}</span>
        </Link>
      ) : null}
    </div>
  );
}

/** Horizontal scroll row. Children should set their own width. */
export function Rail({ children, label, className }: { children: ReactNode; label: string; className?: string }) {
  return (
    <ul aria-label={label} className={cn("rail -mx-4 flex gap-4 overflow-x-auto px-4 pb-3 pt-1 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8", className)}>
      {children}
    </ul>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-sm bg-paper-3 motion-reduce:animate-none", className)} />;
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-md border border-line-strong px-8 py-8 text-center">
      <p className="display text-[22px] leading-[26px]">{title}</p>
      {children ? <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm text-ink-2">{children}</div> : null}
    </div>
  );
}

export const inputClass =
  "min-h-12 w-full rounded-sm border border-line-strong bg-paper-2 px-3 text-sm text-ink placeholder:text-ink-3 focus:border-ink focus:outline-none";

export function Input({ className, ...props }: ComponentPropsWithoutRef<"input">) {
  return <input className={cn(inputClass, className)} {...props} />;
}

export function Select({ className, ...props }: ComponentPropsWithoutRef<"select">) {
  return <select className={cn(inputClass, "appearance-none pr-8", className)} {...props} />;
}

/** Page title block: serif eyebrow, plakat title, optional sub line. */
export function PageTitle({ children, sub, eyebrow, ink, className, lang, subClassName }: { children: ReactNode; sub?: ReactNode; eyebrow?: ReactNode; ink?: string; className?: string; lang?: string; subClassName?: string }) {
  return (
    <header className={cn("mb-6 pt-6 sm:pt-10", className)}>
      {eyebrow ? (
        <p className="eyebrow mb-1 text-ink-2" style={ink ? { color: textInk(ink) } : undefined}>
          {eyebrow}
        </p>
      ) : null}
      <h1 className="plakat text-[48px] leading-[48px] sm:text-[56px] sm:leading-[56px] lg:text-[64px] lg:leading-[60px]" lang={lang}>{children}</h1>
      {sub ? <p className={cn("mt-3 max-w-[65ch] text-[17px] leading-[26px] text-ink-2", subClassName)}>{sub}</p> : null}
    </header>
  );
}

/** A thick rule in a category ink, used under page titles on category pages. */
export function InkRule({ ink, className }: { ink: string; className?: string }) {
  return <div aria-hidden className={cn("h-1.5 w-24", className)} style={{ background: ink }} />;
}
