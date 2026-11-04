"use client";

import { Heart } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { t } from "@/lib/i18n";
import { useLang } from "./lang";
import { cn } from "./ui";

type SavedCtx = { ids: Set<string>; ready: boolean; toggle: (id: string) => Promise<void> };
const Ctx = createContext<SavedCtx | null>(null);

/** Loads the device's saved ids once per page load; buttons read from here. */
export function SavedProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/v1/saved/ids", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((j: { data: string[] }) => alive && setIds(new Set(j.data)))
      .catch(() => {})
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  const toggle = useCallback(
    async (id: string) => {
      const wasSaved = ids.has(id);
      // Optimistic, rolled back on failure.
      setIds((prev) => {
        const next = new Set(prev);
        if (wasSaved) next.delete(id);
        else next.add(id);
        return next;
      });
      const res = await fetch(wasSaved ? `/api/v1/saved/${id}` : "/api/v1/saved", {
        method: wasSaved ? "DELETE" : "POST",
        headers: { "content-type": "application/json" },
        body: wasSaved ? undefined : JSON.stringify({ eventId: id }),
      }).catch(() => null);
      if (!res?.ok) {
        setIds((prev) => {
          const next = new Set(prev);
          if (wasSaved) next.add(id);
          else next.delete(id);
          return next;
        });
      }
    },
    [ids],
  );

  const value = useMemo(() => ({ ids, ready, toggle }), [ids, ready, toggle]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function SaveButton({
  eventId,
  title,
  variant = "button",
}: {
  eventId: string;
  title: string;
  variant?: "overlay" | "button";
}) {
  const ctx = useContext(Ctx);
  const s = t(useLang());
  const saved = ctx?.ids.has(eventId) ?? false;
  const label = saved ? s.unsaveLabel(title) : s.saveLabel(title);

  if (variant === "overlay") {
    return (
      <button
        type="button"
        aria-pressed={saved}
        aria-label={label}
        onClick={() => ctx?.toggle(eventId)}
        className="grid size-10 place-items-center rounded-full bg-overlay text-white backdrop-blur transition-transform active:scale-90"
      >
        <Heart aria-hidden className={cn("size-5", saved && "fill-current text-[#ff8669]")} />
      </button>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={saved}
      onClick={() => ctx?.toggle(eventId)}
      className={cn(
        "inline-flex h-11 items-center gap-2 rounded-full border px-5 text-sm font-semibold transition-colors",
        saved ? "border-accent bg-accent-soft text-accent-soft-fg" : "border-border bg-surface hover:bg-surface-2",
      )}
    >
      <Heart aria-hidden className={cn("size-4", saved && "fill-current")} />
      {saved ? s.saved : s.save}
      <span className="sr-only">: {title}</span>
    </button>
  );
}
