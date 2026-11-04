import { Link } from "../lang";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

/* Small design system. Tokens live in app/globals.css; everything here uses them via Tailwind. */

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export function Container({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return <div className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6", className)} {...props} />;
}

type ButtonVariant = "primary" | "secondary" | "ghost";
const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none";
const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-accent text-accent-fg hover:bg-accent-hover",
  secondary: "bg-surface text-fg border border-border hover:bg-surface-2",
  ghost: "text-fg hover:bg-surface-2",
};
const buttonSizes = { sm: "h-9 px-3.5 text-sm", md: "h-11 px-5 text-sm", lg: "h-12 px-6 text-base" };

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

type BadgeTone = "neutral" | "accent" | "solid" | "success";
const badgeTones: Record<BadgeTone, string> = {
  neutral: "bg-surface-2 text-fg",
  accent: "bg-accent-soft text-accent-soft-fg",
  solid: "bg-fg text-bg",
  success: "bg-surface-2 text-success",
};

export function Badge({ tone = "neutral", className, ...props }: ComponentPropsWithoutRef<"span"> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", badgeTones[tone], className)}
      {...props}
    />
  );
}

/** Filter/quick chip. Renders a link; `active` marks the current filter. */
export function Chip({
  active = false,
  className,
  ...props
}: ComponentPropsWithoutRef<typeof Link> & { active?: boolean }) {
  return (
    <Link
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors",
        active ? "border-fg bg-fg text-bg" : "border-border bg-surface text-fg hover:border-fg",
        className,
      )}
      {...props}
    />
  );
}

export function SectionHeader({ title, href, linkLabel = "Sjá allt", id }: { title: string; href?: string; linkLabel?: string; id?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <h2 id={id} className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
        {title}
      </h2>
      {href ? (
        <Link href={href} className="shrink-0 text-sm font-semibold text-accent hover:underline">
          {linkLabel}
          <span className="sr-only">: {title}</span>
        </Link>
      ) : null}
    </div>
  );
}

/** Horizontal scroll row. Children should set their own width. */
export function Rail({ children, label }: { children: ReactNode; label: string }) {
  return (
    <ul aria-label={label} className="rail -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
      {children}
    </ul>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-xl bg-surface-2", className)} />;
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center">
      <p className="font-display text-lg font-semibold">{title}</p>
      {children ? <div className="mt-2 text-sm text-muted">{children}</div> : null}
    </div>
  );
}

export const inputClass =
  "h-11 w-full rounded-full border border-border bg-surface px-4 text-sm text-fg placeholder:text-muted focus:border-fg focus:outline-none";

export function Input({ className, ...props }: ComponentPropsWithoutRef<"input">) {
  return <input className={cn(inputClass, className)} {...props} />;
}

export function Select({ className, ...props }: ComponentPropsWithoutRef<"select">) {
  return <select className={cn(inputClass, "appearance-none pr-8", className)} {...props} />;
}

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <header className="mb-6 pt-6 sm:pt-10">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">{children}</h1>
      {sub ? <p className="mt-2 max-w-2xl text-muted">{sub}</p> : null}
    </header>
  );
}
