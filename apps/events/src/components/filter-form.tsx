"use client";

import { useRef } from "react";
import type { EventFilters, PageView, SortKey } from "@/lib/filters";
import { localize } from "@/lib/i18n";
import { useLang } from "./lang";
import { Select } from "./ui";

const COPY = {
  is: {
    sort: { dags: "Dagsetning", mikilvaegt: "Mælt með", vinsaelt: "Vinsælast", verd: "Verð", nytt: "Nýjast í sölu" } as Record<SortKey, string>,
    category: "Flokkur",
    allCategories: "Allir flokkar",
    town: "Bær",
    allTowns: "Allt landið",
    order: "Röðun",
    free: "Ókeypis",
    kids: "Fyrir börn",
    fresh: "Nýtt í sölu",
    apply: "Sía",
  },
  en: {
    sort: { dags: "Date", mikilvaegt: "Recommended", vinsaelt: "Most popular", verd: "Price", nytt: "Newest on sale" } as Record<SortKey, string>,
    category: "Category",
    allCategories: "All categories",
    town: "Town",
    allTowns: "All of Iceland",
    order: "Sort",
    free: "Free",
    kids: "For kids",
    fresh: "Just on sale",
    apply: "Filter",
  },
};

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
  const lang = useLang();
  const c = COPY[lang];
  const form = useRef<HTMLFormElement>(null);
  const submit = () => form.current?.requestSubmit();

  return (
    <form ref={form} action={localize("/vidburdir", lang)} method="get" className="flex flex-wrap items-center gap-2">
      {filters.q ? <input type="hidden" name="q" value={filters.q} /> : null}
      {filters.when ? <input type="hidden" name="hvenaer" value={filters.when} /> : null}
      {filters.from ? <input type="hidden" name="fra" value={filters.from} /> : null}
      {filters.to ? <input type="hidden" name="til" value={filters.to} /> : null}
      {filters.venue ? <input type="hidden" name="stadur" value={filters.venue} /> : null}
      {view !== "listi" ? <input type="hidden" name="syn" value={view} /> : null}

      <label className="sr-only" htmlFor="f-flokkur">
        {c.category}
      </label>
      <Select id="f-flokkur" name="flokkur" defaultValue={filters.category ?? ""} onChange={submit} className="w-auto min-w-36">
        <option value="">{c.allCategories}</option>
        {categories.map((x) => (
          <option key={x.slug} value={x.slug}>
            {x.name}
          </option>
        ))}
      </Select>

      <label className="sr-only" htmlFor="f-baer">
        {c.town}
      </label>
      <Select id="f-baer" name="baer" defaultValue={filters.city ?? ""} onChange={submit} className="w-auto min-w-32">
        <option value="">{c.allTowns}</option>
        {cities.map((x) => (
          <option key={x} value={x}>
            {x}
          </option>
        ))}
      </Select>

      <label className="sr-only" htmlFor="f-rodun">
        {c.order}
      </label>
      <Select id="f-rodun" name="rodun" defaultValue={filters.sort} onChange={submit} className="w-auto min-w-36">
        {(Object.keys(c.sort) as SortKey[]).map((k) => (
          <option key={k} value={k}>
            {c.sort[k]}
          </option>
        ))}
      </Select>

      <label className={toggleClass}>
        <input type="checkbox" name="okeypis" value="1" defaultChecked={filters.free} onChange={submit} className={checkClass} /> {c.free}
      </label>
      <label className={toggleClass}>
        <input type="checkbox" name="born" value="1" defaultChecked={filters.kids} onChange={submit} className={checkClass} /> {c.kids}
      </label>
      <label className={toggleClass}>
        <input type="checkbox" name="nytt" value="1" defaultChecked={filters.newOnSale} onChange={submit} className={checkClass} /> {c.fresh}
      </label>

      <noscript>
        <button type="submit" className="h-11 rounded-full bg-fg px-5 text-sm font-semibold text-bg">
          {c.apply}
        </button>
      </noscript>
    </form>
  );
}
