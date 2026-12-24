import { Ticket } from "lucide-react";
import type { Lang } from "@/lib/locale";
import { TicketLink } from "./signals";
import { buttonClass, cn } from "./ui";
import { say } from "@/lib/say";

/**
 * The ticket action on a phone, pinned just above the bottom navigation so it is never under it.
 * The text beside the button is the price as the source publishes it, or the showing's day and time. From 768 px (no bottom nav) the inline button
 * on the page is enough, so the bar hides. A spacer keeps the end of the page clear of it.
 */
export function StickyBookingBar({ eventId, href, label, price, lang, className }: { eventId: string; href: string; label: string; price?: string | null; lang: Lang; className?: string }) {
  return (
    <>
      <div aria-hidden className="h-20 md:hidden" />
      <div className={cn("fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-paper/95 px-4 py-2 backdrop-blur-md md:hidden", className)}>
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3">
          {price ? <p className="min-w-0 text-sm font-semibold tabular-nums">{price}</p> : <span />}
          <TicketLink eventId={eventId} href={href} target="_blank" rel="noopener noreferrer" className={cn(buttonClass("primary", "md"), "shrink-0 px-5")}>
            <Ticket aria-hidden className="size-4" />
            {label}
            <span className="sr-only"> {say(lang, "(opnast í nýjum flipa)", "(opens in a new tab)")}</span>
          </TicketLink>
        </div>
      </div>
    </>
  );
}
