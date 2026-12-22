"use client";

import { Heart } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { fill } from "@/lib/locale";
import { SAVED_FLAG_COOKIE } from "@/lib/saved-flag";
import { useStrings } from "./lang";
import { cn } from "./ui";

type SavedCtx = { ids: Set<string>; ready: boolean; toggle: (id: string) => Promise<void> };
const Ctx = createContext<SavedCtx | null>(null);

/** True when this device has saved something (the flag cookie set by POST /api/v1/saved). */
function hasSavedFlag(): boolean {
  return document.cookie.split("; ").some((part) => part === `${SAVED_FLAG_COOKIE}=1`);
}

/**
 * Loads the device's saved ids once per page load; buttons read from here. A device that never saved
 * anything has no flag cookie, so it makes no request at all.
 */
export function SavedProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    // Without the flag cookie there is nothing to load: ready at once, no request.
    const load: Promise<{ data: string[] }> = hasSavedFlag() ? fetch("/api/v1/saved/ids", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { data: [] })) : Promise.resolve({ data: [] });
    load
      .then((j) => alive && j.data.length && setIds(new Set(j.data)))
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
  const s = useStrings();
  const saved = ctx?.ids.has(eventId) ?? false;
  const [popping, setPopping] = useState(false);
  const label = fill(saved ? s.unsaveLabel : s.saveLabel, { title });
  const press = () => {
    setPopping(true);
    setTimeout(() => setPopping(false), 300);
    void ctx?.toggle(eventId);
  };

  if (variant === "overlay") {
    return (
      <button
        type="button"
        aria-pressed={saved}
        aria-label={label}
        onClick={press}
        className="grid size-12 place-items-center rounded-full border border-white/20 bg-overlay text-white backdrop-blur"
      >
        <Heart aria-hidden className={cn("size-4.5", popping && "pop", saved && "fill-current text-red")} strokeWidth={2} />
      </button>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={saved}
      onClick={press}
      className={cn(
        "inline-flex h-12 items-center gap-2 rounded-sm border px-4 text-sm font-semibold transition-colors",
        saved ? "border-red bg-paper-2 text-red-text" : "border-line-strong bg-paper-2 hover:bg-paper-3",
      )}
    >
      <Heart aria-hidden className={cn("size-4", popping && "pop", saved && "fill-current")} />
      {saved ? s.saved : s.save}
      <span className="sr-only">: {title}</span>
    </button>
  );
}
