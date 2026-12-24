"use client";

import { CalendarCheck } from "lucide-react";
import { useId, useRef } from "react";
import type { Lang } from "@/lib/locale";
import { buttonClass, cn } from "./ui";

/**
 * A restaurant with more than one location shares one booking page in the stored data.
 * The chooser names the count, then opens that page. Individual addresses are not invented.
 */
export function LocationChooser({
  href,
  lang,
  placeName,
  count,
  provider,
  size = "md",
  className,
  ariaLabel,
}: {
  href: string;
  lang: Lang;
  placeName: string;
  count: number;
  provider: string | null;
  size?: "md" | "lg";
  className?: string;
  ariaLabel: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const en = lang === "en";
  const locations = en ? `${count} locations` : `${count} staðsetningar`;
  return (
    <>
      <button type="button" className={cn(buttonClass("book", size), "min-w-[136px] px-5", className)} aria-haspopup="dialog" aria-label={ariaLabel} onClick={() => dialog.current?.showModal()}>
        <CalendarCheck aria-hidden className="size-5" strokeWidth={1.75} />
        {en ? "Book a table" : "Panta borð"}
      </button>
      <dialog ref={dialog} aria-labelledby={titleId} className="w-[min(100%-2rem,24rem)] rounded-md border border-line bg-paper p-6 text-ink shadow-none backdrop:bg-overlay">
        <h2 id={titleId} className="display text-[22px] leading-[26px]">
          {en ? "Choose a location" : "Veldu staðsetningu"}
        </h2>
        <p className="mt-3 text-sm leading-5 text-ink-2">
          {en
            ? `${placeName} has ${locations}. The listing does not name each address. The booking page${provider ? ` on ${provider}` : ""} shows the locations.`
            : `${placeName} er með ${locations}. Listinn nefnir ekki hvert heimilisfang. Bókunarsíðan${provider ? ` hjá ${provider}` : ""} sýnir staðsetningarnar.`}
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <a href={href} target="_blank" rel="noopener noreferrer" className={cn(buttonClass("book", "lg"), "w-full")}>
            <CalendarCheck aria-hidden className="size-5" strokeWidth={1.75} />
            {en ? "Book a table" : "Panta borð"}
            <span className="sr-only"> {en ? "(opens in a new tab)" : "(opnast í nýjum flipa)"}</span>
          </a>
          <button type="button" className={cn(buttonClass("call", "md"), "w-full")} onClick={() => dialog.current?.close()}>
            {en ? "Close" : "Loka"}
          </button>
        </div>
      </dialog>
    </>
  );
}
