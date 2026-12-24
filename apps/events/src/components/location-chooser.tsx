"use client";

import { CalendarCheck } from "lucide-react";
import { useId, useRef } from "react";
import type { Lang } from "@/lib/locale";
import { buttonClass, cn } from "./ui";
import { say } from "@/lib/say";

/**
 * Shown only when a listing stores a separate booking URL for each location.
 * A shared URL skips this step: the count stays plain text beside the address.
 */
export function LocationChooser({
  lang,
  placeName,
  choices,
  size = "md",
  className,
  ariaLabel,
}: {
  lang: Lang;
  placeName: string;
  choices: { label: string; href: string }[];
  size?: "md" | "lg";
  className?: string;
  ariaLabel: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const en = lang === "en";
  return (
    <>
      <button type="button" className={cn(buttonClass("book", size), "min-w-[136px] px-5", className)} aria-haspopup="dialog" aria-label={ariaLabel} onClick={() => dialog.current?.showModal()}>
        <CalendarCheck aria-hidden className="size-5" strokeWidth={1.75} />
        {say(lang, "Panta borð", "Book a table")}
      </button>
      <dialog ref={dialog} aria-labelledby={titleId} className="w-[min(100%-2rem,24rem)] rounded-md border border-line bg-paper p-6 text-ink shadow-none backdrop:bg-overlay">
        <h2 id={titleId} className="display text-[22px] leading-[26px]">
          {en ? `Choose a location at ${placeName}` : `Veldu staðsetningu hjá ${placeName}`}
        </h2>
        <ul className="mt-4 flex flex-col gap-2">
          {choices.map((choice) => (
            <li key={choice.href}>
              <a href={choice.href} target="_blank" rel="noopener noreferrer" className={cn(buttonClass("book", "md"), "w-full")}>
                <CalendarCheck aria-hidden className="size-5" strokeWidth={1.75} />
                {choice.label}
                <span className="sr-only"> {say(lang, "(opnast í nýjum flipa)", "(opens in a new tab)")}</span>
              </a>
            </li>
          ))}
        </ul>
        <button type="button" className={cn(buttonClass("call", "md"), "mt-3 w-full")} onClick={() => dialog.current?.close()}>
          {say(lang, "Loka", "Close")}
        </button>
      </dialog>
    </>
  );
}
