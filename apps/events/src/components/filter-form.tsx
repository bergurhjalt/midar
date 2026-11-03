"use client";

import { useRef } from "react";
import type { EventFilters, PageView, SortKey } from "@/lib/filters";
import { Select } from "./ui";

const SORT_LABEL: Record<SortKey, string> = { dags: "Dagsetning", vinsaelt: "Vinsælast", verd: "Verð", nytt: "Nýjast í sölu" };

const toggleClass = "inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm has-[:checked]:border-fg";
const checkClass = "size-4 accent-accent";

/**
 * Plain GET form so filters live in the URL and work without JavaScript;
 * with JavaScript every change submits immediately.
 */
export function FilterForm({
  filters,
  view,
  categories,
  cities,
}: {
  filters: EventFilters;
  view: PageView;
  categories: { slug: string; name: string }[];
  cities: string[];
}) {
  const form = useRef<HTMLFormElement>(null);
  const submit = () => form.current?.requestSubmit();

  return (
    <form ref={form} action="/vidburdir" method="get" className="flex flex-wrap items-center gap-2">
      {filters.q ? <input type="hidden" name="q" value={filters.q} /> : null}
      {filters.when ? <input type="hidden" name="hvenaer" value={filters.when} /> : null}
      {filters.from ? <input type="hidden" name="fra" value={filters.from} /> : null}
      {filters.to ? <input type="hidden" name="til" value={filters.to} /> : null}
      {filters.venue ? <input type="hidden" name="stadur" value={filters.venue} /> : null}
      {view !== "listi" ? <input type="hidden" name="syn" value={view} /> : null}

      <label className="sr-only" htmlFor="f-flokkur">
        Flokkur
      </label>
      <Select id="f-flokkur" name="flokkur" defaultValue={filters.category ?? ""} onChange={submit} className="w-auto min-w-36">
        <option value="">Allir flokkar</option>
        {categories.map((c) => (
          <option key={c.slug} value={c.slug}>
            {c.name}
          </option>
        ))}
      </Select>

      <label className="sr-only" htmlFor="f-baer">
        Bær
      </label>
      <Select id="f-baer" name="baer" defaultValue={filters.city ?? ""} onChange={submit} className="w-auto min-w-32">
        <option value="">Allt landið</option>
        {cities.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </Select>

      <label className="sr-only" htmlFor="f-rodun">
        Röðun
      </label>
      <Select id="f-rodun" name="rodun" defaultValue={filters.sort} onChange={submit} className="w-auto min-w-36">
        {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => (
          <option key={k} value={k}>
            {SORT_LABEL[k]}
          </option>
        ))}
      </Select>

      <label className={toggleClass}>
        <input type="checkbox" name="okeypis" value="1" defaultChecked={filters.free} onChange={submit} className={checkClass} /> Ókeypis
      </label>
      <label className={toggleClass}>
        <input type="checkbox" name="born" value="1" defaultChecked={filters.kids} onChange={submit} className={checkClass} /> Fyrir börn
      </label>
      <label className={toggleClass}>
        <input type="checkbox" name="nytt" value="1" defaultChecked={filters.newOnSale} onChange={submit} className={checkClass} /> Nýtt í sölu
      </label>

      <noscript>
        <button type="submit" className="h-11 rounded-full bg-fg px-5 text-sm font-semibold text-bg">
          Sía
        </button>
      </noscript>
    </form>
  );
}
