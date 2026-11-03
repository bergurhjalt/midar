import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn, inputClass } from "@/components/ui";

/* Server-renderable form primitives for the admin. */

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-1.5 text-sm", className)}>
      <span className="font-semibold">{label}</span>
      {children}
      {hint ? <span className="text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

const boxClass = "rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-fg placeholder:text-muted focus:border-fg focus:outline-none";

export function TextInput({ className, ...props }: ComponentPropsWithoutRef<"input">) {
  return <input className={cn(boxClass, "h-11", className)} {...props} />;
}

export function TextArea({ className, ...props }: ComponentPropsWithoutRef<"textarea">) {
  return <textarea className={cn(boxClass, "min-h-28", className)} {...props} />;
}

export function SelectInput({ className, ...props }: ComponentPropsWithoutRef<"select">) {
  return <select className={cn(boxClass, "h-11", className)} {...props} />;
}

export function Checkbox({ label, className, ...props }: ComponentPropsWithoutRef<"input"> & { label: string }) {
  return (
    <label className={cn("inline-flex h-11 items-center gap-2 text-sm font-medium", className)}>
      <input type="checkbox" className="size-4 accent-accent" {...props} /> {label}
    </label>
  );
}

/** `?ok=` or `?villa=` after a redirecting server action. */
export function Notice({ ok, villa }: { ok?: string; villa?: string }) {
  if (villa) {
    return (
      <p role="alert" className="mb-6 rounded-xl border border-accent bg-accent-soft px-4 py-3 text-sm font-medium text-accent-soft-fg">
        {villa}
      </p>
    );
  }
  if (ok) {
    return (
      <p role="status" className="mb-6 rounded-xl border border-border bg-surface-2 px-4 py-3 text-sm font-medium text-success">
        {ok}
      </p>
    );
  }
  return null;
}

export function AdminTitle({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <h1 className="font-display text-3xl font-bold tracking-tight">{children}</h1>
      {actions}
    </div>
  );
}

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-2xl border border-border bg-surface", className)}>
      <table className="w-full text-left text-sm [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-3 [&_th]:text-xs [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-muted [&_tr+tr]:border-t [&_tr+tr]:border-border">
        {children}
      </table>
    </div>
  );
}

export const selectClass = cn(inputClass, "appearance-none pr-8");

/** datetime-local value for an Iceland (UTC) instant. */
export const toLocalInput = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 16) : "");
