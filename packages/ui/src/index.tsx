import type { ComponentPropsWithoutRef, ReactNode } from "react";

function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export function Container({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return <div className={cx("mx-auto w-full max-w-3xl px-4", className)} {...props} />;
}

export function PageHeading({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight">{children}</h1>
      {sub ? <p className="mt-1 text-sm text-neutral-500">{sub}</p> : null}
    </header>
  );
}

export function List({ className, ...props }: ComponentPropsWithoutRef<"ul">) {
  return (
    <ul
      className={cx("divide-y divide-neutral-200 border-y border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800", className)}
      {...props}
    />
  );
}

export type EventRowProps = {
  title: string;
  when: string;
  where?: string | null;
  href?: string | null;
  badge?: string | null;
  dateTime?: string;
};

export function EventRow({ title, when, where, href, badge, dateTime }: EventRowProps) {
  const name = href ? (
    <a href={href} className="hover:underline" target="_blank" rel="noreferrer">
      {title}
    </a>
  ) : (
    title
  );
  return (
    <li className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-baseline sm:gap-4">
      <time dateTime={dateTime} className="shrink-0 text-sm tabular-nums text-neutral-500 sm:w-44">
        {when}
      </time>
      <div className="min-w-0">
        <p className="font-medium">
          {name}
          {badge ? (
            <span className="ml-2 rounded bg-neutral-100 px-1.5 py-0.5 text-xs text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
              {badge}
            </span>
          ) : null}
        </p>
        {where ? <p className="text-sm text-neutral-500">{where}</p> : null}
      </div>
    </li>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500 dark:border-neutral-700">{children}</p>;
}
