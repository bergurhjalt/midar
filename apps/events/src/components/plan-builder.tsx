"use client";

import { Users } from "lucide-react";
import { useState } from "react";
import { fill } from "@/lib/locale";
import { createPlanAction } from "@/server/plan-actions";
import { useLang, useStrings } from "./lang";
import { cn } from "./ui";

const MAX = 5;

/** Pick 1 to 5 saved events and turn them into a shareable "Við förum" plan. */
export function PlanBuilder({ events }: { events: { id: string; title: string; when: string }[] }) {
  const lang = useLang();
  const s = useStrings().plan;
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= MAX ? p : [...p, id]));
  return (
    <section aria-labelledby="plan-t" className="mt-10 rounded-md border border-line-strong bg-paper-2 p-6">
      <h2 id="plan-t" className="flex items-center gap-2 plakat text-2xl">
        <Users aria-hidden className="size-6 text-red" /> {s.title}
      </h2>
      <p className="mt-1 text-ink-2">{s.pick}</p>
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
                  <label className={cn("flex cursor-pointer items-center gap-3 rounded-md border px-4 py-3", on ? "border-fg" : "border-line-strong", disabled && "cursor-not-allowed opacity-50")}>
                    <input type="checkbox" name="eventId" value={e.id} checked={on} disabled={disabled} onChange={() => toggle(e.id)} className="size-4 accent-[var(--ink)]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{e.title}</span>
                      <span className="text-sm text-ink-2">{e.when}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
        {picked.length >= MAX ? <p className="mt-2 text-sm text-ink-2">{s.max}</p> : null}
        <button type="submit" disabled={picked.length === 0} className="mt-4 h-12 rounded-sm bg-ink px-5 text-sm font-semibold text-paper disabled:opacity-50">
          {fill(s.make, { n: picked.length })}
        </button>
      </form>
    </section>
  );
}
