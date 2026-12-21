import { CalendarPlus } from "lucide-react";
import { t, type Lang } from "@/lib/i18n";
import { absoluteUrl } from "@/lib/site";

/**
 * Subscribe to an iCal feed: webcal:// opens Apple Calendar (and most desktop clients), the Google
 * link adds it to Google Calendar. `feed` is the path, e.g. "/dagatal/stadur/harpa.ics".
 */
export function CalendarSubscribe({ feed, lang, className }: { feed: string; lang: Lang; className?: string }) {
  const s = t(lang);
  const https = absoluteUrl(feed);
  const webcal = https.replace(/^https?:/, "webcal:");
  const google = `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`;
  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <a href={webcal} className="inline-flex h-12 items-center gap-2 rounded-sm border border-line-strong bg-paper-2 px-5 font-semibold hover:bg-paper-3">
          <CalendarPlus aria-hidden className="size-4" />
          {s.subscribeCalendar}
        </a>
        <a href={google} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center font-semibold text-red hover:underline">
          Google Calendar
        </a>
        <a href={https} className="inline-flex min-h-12 items-center font-semibold text-red hover:underline">
          .ics
        </a>
      </div>
      <p className="mt-2 text-xs text-ink-2">{s.subscribeCalendarHint}</p>
    </div>
  );
}
