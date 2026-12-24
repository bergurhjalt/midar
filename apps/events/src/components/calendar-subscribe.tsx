"use client";

import { ExternalLink } from "@/components/external-link";
import { CalendarPlus } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { Lang } from "@/lib/locale";
import { useStrings } from "./lang";
import { absoluteUrl } from "@/lib/site";
import { say } from "@/lib/say";

/**
 * One calendar button. The menu offers Google Calendar and the Apple / .ics feed.
 * `feed` is the path, e.g. "/dagatal/stadur/harpa.ics".
 */
export function CalendarSubscribe({ feed, lang, className }: { feed: string; lang: Lang; className?: string }) {
  const s = useStrings();
  const https = absoluteUrl(feed);
  const webcal = https.replace(/^https?:/, "webcal:");
  const google = `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`;
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className={className}>
      <div className="relative">
        <button
          type="button"
          className="inline-flex h-12 items-center gap-2 rounded-sm border border-line-strong bg-paper-2 px-5 font-semibold text-ink hover:bg-paper-3"
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => setOpen((value) => !value)}
        >
          <CalendarPlus aria-hidden className="size-4" />
          {s.subscribeCalendar}
        </button>
        {open ? (
          <div id={menuId} role="menu" className="absolute left-0 z-30 mt-1 min-w-56 border border-line-strong bg-paper py-1 shadow-sm">
            <ExternalLink lang={lang} role="menuitem" href={google} className="flex h-12 items-center px-4 font-semibold text-ink hover:bg-paper-2">
              Google Calendar
            </ExternalLink>
            <a role="menuitem" href={webcal} className="flex h-12 items-center px-4 font-semibold text-ink hover:bg-paper-2">
              {say(lang, "Apple dagatal", "Apple Calendar")}
            </a>
            <a role="menuitem" href={https} className="flex h-12 items-center px-4 font-semibold text-ink hover:bg-paper-2">
              .ics
            </a>
          </div>
        ) : null}
      </div>
      <p className="mt-2 text-xs text-ink-2">{s.subscribeCalendarHint}</p>
    </div>
  );
}
