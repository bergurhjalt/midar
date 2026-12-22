"use client";

import { Check, SlidersHorizontal, X } from "lucide-react";
import { useRef } from "react";
import { AGE_KEYS, hasActiveFilters, PRICE_BANDS, SORT_KEYS, toPageParams, type EventFilters, type PageView } from "@/lib/filter-params";
import { localize } from "@/lib/locale";
import { Link, useLang, useStrings } from "./lang";
import { cn } from "./ui";

export type RegionOption = { slug: string; name: string };

/**
 * Compact pill filters plus a filter sheet (DESIGN.md §5). Pills are links (no JavaScript needed);
 * the sheet is a <dialog> with a plain GET form, so every state lives in the URL.
 */
export function FilterBar({
  filters,
  basePath = "/vidburdir",
  regions,
  view,
  hideKids = false,
  sheetOnly = false,
  className,
}: {
  filters: EventFilters;
  basePath?: string;
  regions: RegionOption[];
  view?: PageView;
  hideKids?: boolean;
  /** Home keeps the sheet behind one button. Listing pages still show the chip row. */
  sheetOnly?: boolean;
  className?: string;
}) {
  const lang = useLang();
  const strings = useStrings();
  const s = strings.filters;
  const dialog = useRef<HTMLDialogElement>(null);
  const href = (patch: Partial<EventFilters>) => `${basePath}?${toPageParams({ ...filters, page: undefined, view, ...patch }).toString()}`;
  const activeCount = [filters.price, filters.region, filters.free && !filters.price, filters.kids, filters.age, filters.accessible].filter(Boolean).length;

  const pill = (active: boolean, label: string, to: string, ink?: string) => (
    <Link
      href={to}
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex h-12 shrink-0 items-center gap-1 rounded-sm border px-3 text-sm font-semibold transition-colors duration-150",
        active ? "border-ink bg-ink text-paper" : "border-line-strong bg-paper-2 text-ink hover:bg-paper-3",
      )}
      style={active && ink ? { background: ink, borderColor: ink } : undefined}
    >
      {active ? <Check aria-hidden className="size-3.5" /> : null}
      {label}
    </Link>
  );

  const trigger = (
    <button
      type="button"
      onClick={() => dialog.current?.showModal()}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-[16px] border border-ink bg-paper-2 font-semibold hover:bg-paper-3",
        "h-12 px-3 text-sm",
      )}
    >
      <SlidersHorizontal aria-hidden className="size-3.5" />
      {s.title}
      {activeCount ? <span className="grid size-4 place-items-center rounded-xs bg-ink text-[10px] text-paper">{activeCount}</span> : null}
    </button>
  );

  return (
    <div className={cn("flex items-center gap-2", className)}>
      {sheetOnly ? trigger : null}
      {sheetOnly ? null : (
      <div className="rail -mx-4 flex min-w-0 flex-1 gap-2 overflow-x-auto px-4 pe-8 min-[820px]:flex-wrap min-[820px]:overflow-visible min-[820px]:pe-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        {trigger}
        {pill(Boolean(filters.price), filters.price ? s.prices[filters.price]! : s.price, filters.price ? href({ price: undefined, free: undefined }) : href({ price: "undir-3000" }))}
        {pill(Boolean(filters.region), filters.region ? regions.find((r) => r.slug === filters.region)?.name ?? s.region : s.region, filters.region ? href({ region: undefined }) : href({ region: "hofudborgarsvaedid" }))}
        {hideKids ? null : pill(Boolean(filters.kids), s.kids, href({ kids: filters.kids ? undefined : true }), "var(--cat-fjolskyldan)")}
        {pill(Boolean(filters.age), filters.age ? s.ages[filters.age]! : s.age, filters.age ? href({ age: undefined }) : href({ age: "allir" }))}
        {pill(Boolean(filters.accessible), s.accessible, href({ accessible: filters.accessible ? undefined : true }))}
        {hasActiveFilters(filters) ? (
          <Link href={href({ q: undefined, category: filters.category, venue: filters.venue, city: undefined, postal: undefined, region: undefined, free: undefined, kids: undefined, newOnSale: undefined, price: undefined, age: undefined, accessible: undefined })} className="inline-flex h-12 shrink-0 items-center gap-1 px-2 text-sm font-semibold text-ink-2 hover:text-ink">
            <X aria-hidden className="size-3.5" /> {s.clear}
          </Link>
        ) : null}
      </div>
      )}

      <dialog
        ref={dialog}
        aria-label={s.title}
        className="sheet fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none rounded-t-lg border border-line bg-paper p-0 text-ink backdrop:bg-overlay sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[32rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-md"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
      >
        <form method="get" action={localize(basePath, lang)} className="flex max-h-[85dvh] flex-col">
          {filters.q ? <input type="hidden" name="q" value={filters.q} /> : null}
          {filters.category ? <input type="hidden" name="flokkur" value={filters.category} /> : null}
          {filters.venue ? <input type="hidden" name="stadur" value={filters.venue} /> : null}
          {filters.postal ? <input type="hidden" name="postnr" value={filters.postal} /> : null}
          {filters.city ? <input type="hidden" name="baer" value={filters.city} /> : null}
          {filters.when ? <input type="hidden" name="hvenaer" value={filters.when} /> : null}
          {filters.day ? <input type="hidden" name="dagur" value={filters.day} /> : null}
          {filters.sport ? <input type="hidden" name="grein" value={filters.sport} /> : null}
          {filters.competition ? <input type="hidden" name="mot" value={filters.competition} /> : null}
          {view && view !== "listi" ? <input type="hidden" name="syn" value={view} /> : null}
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="plakat text-2xl">{s.title}</h2>
            <button type="button" onClick={() => dialog.current?.close()} aria-label={strings.close} className="grid size-12 place-items-center rounded-sm hover:bg-paper-3">
              <X aria-hidden className="size-5" />
            </button>
          </div>
          <div className="flex flex-col gap-6 overflow-y-auto px-5 py-5">
            <Field label={s.price}>
              <Options name="verd" value={filters.price ?? ""} options={[["", s.anyPrice], ...PRICE_BANDS.map((b) => [b, s.prices[b]!] as [string, string])]} />
            </Field>
            <Field label={s.region}>
              <Options name="svaedi" value={filters.region ?? ""} options={[["", s.anyRegion], ...regions.map((r) => [r.slug, r.name] as [string, string])]} />
            </Field>
            <Field label={s.age}>
              <Options name="aldur" value={filters.age ?? ""} options={[["", s.anyAge], ...AGE_KEYS.map((a) => [a, s.ages[a]!] as [string, string])]} />
            </Field>
            <div className="flex flex-col gap-2">
              {hideKids ? null : <Toggle name="born" checked={Boolean(filters.kids)} label={s.kids} />}
              <Toggle name="adgengi" checked={Boolean(filters.accessible)} label={s.accessible} hint={s.accessibleHint} />
              <Toggle name="igangi" checked={Boolean(filters.kinds && filters.kinds.includes("exhibition"))} label={s.includeOngoing} />
            </div>
            <Field label={s.sort}>
              <Options name="rodun" value={filters.sort} options={SORT_KEYS.map((k) => [k, s.sorts[k]!] as [string, string])} />
            </Field>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-4">
            <Link href={href({ q: filters.q, free: undefined, kids: undefined, price: undefined, region: undefined, age: undefined, accessible: undefined, kinds: undefined, sort: "dags" })} className="inline-flex h-12 items-center text-sm font-semibold text-ink-2 hover:text-ink">
              {s.clear}
            </Link>
            <button type="submit" className="h-12 rounded-sm bg-ink px-5 text-sm font-semibold text-paper">
              {s.apply}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-2">{label}</legend>
      {children}
    </fieldset>
  );
}

function Options({ name, value, options }: { name: string; value: string; options: [string, string][] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, label]) => (
        <label key={v || "any"} className="inline-flex h-12 cursor-pointer items-center rounded-sm border border-line-strong bg-paper-2 px-3 text-sm font-medium has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-paper">
          <input type="radio" name={name} value={v} defaultChecked={value === v} className="sr-only" />
          {label}
        </label>
      ))}
    </div>
  );
}

function Toggle({ name, checked, label, hint }: { name: string; checked: boolean; label: string; hint?: string }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-sm border border-line-strong bg-paper-2 px-3 py-2.5 has-[:checked]:border-ink">
      <input type="checkbox" name={name} value="1" defaultChecked={checked} className="size-5 shrink-0 accent-[var(--ink)]" />
      <span className="text-sm font-medium">
        {label}
        {hint ? <span className="block text-xs font-normal text-ink-2">{hint}</span> : null}
      </span>
    </label>
  );
}
