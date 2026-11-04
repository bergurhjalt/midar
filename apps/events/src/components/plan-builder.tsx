"use client";

import { Users } from "lucide-react";
import { useState } from "react";
import { t } from "@/lib/i18n";
import { createPlanAction } from "@/server/plan-actions";
import { useLang } from "./lang";
import { cn } from "./ui";

const MAX = 5;

/** Pick 1 to 5 saved events and turn them into a shareable "Við förum" plan. */
export function PlanBuilder({ events }: { events: { id: string; title: string; when: string }[] }) {
  const lang = useLang();
  const s = t(lang).plan;
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= MAX ? p : [...p, id]));
  return (
    <section aria-labelledby="plan-t" className="mt-10 rounded-3xl border border-border bg-surface p-6">
      <h2 id="plan-t" className="flex items-center gap-2 font-display text-2xl font-bold tracking-tight">
        <Users aria-hidden className="size-6 text-accent" /> {s.title}
      </h2>
      <p className="mt-1 text-muted">{s.pick}</p>
      <form action={createPlanAction} className="mt-4">
        <input type="hidden" name="lang" value={lang} />
        <fieldset>
          <legend className="sr-only">{s.pick}</legend>
          <ul className="flex flex-col gap-2">
            {events.map((e) => {
              const on = picked.includes(e.id);
              const disabled = !on && picked.length >= MAX;
              return (
                <li key={e.id}>
                  <label className={cn("flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3", on ? "border-fg" : "border-border", disabled && "cursor-not-allowed opacity-50")}>
                    <input type="checkbox" name="eventId" value={e.id} checked={on} disabled={disabled} onChange={() => toggle(e.id)} className="size-4 accent-accent" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{e.title}</span>
                      <span className="text-sm text-muted">{e.when}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
        {picked.length >= MAX ? <p className="mt-2 text-sm text-muted">{s.max}</p> : null}
        <button type="submit" disabled={picked.length === 0} className="mt-4 h-11 rounded-full bg-fg px-5 text-sm font-semibold text-bg disabled:opacity-50">
          {s.make(picked.length)}
        </button>
      </form>
    </section>
  );
}
