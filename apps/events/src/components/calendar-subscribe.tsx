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
        <a href={webcal} className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-surface px-5 font-semibold hover:bg-surface-2">
          <CalendarPlus aria-hidden className="size-4" />
          {s.subscribeCalendar}
        </a>
        <a href={google} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent hover:underline">
          Google Calendar
        </a>
        <a href={https} className="font-semibold text-accent hover:underline">
          .ics
        </a>
      </div>
      <p className="mt-2 text-xs text-muted">{s.subscribeCalendarHint}</p>
    </div>
  );
}
