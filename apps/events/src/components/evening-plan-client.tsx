"use client";

import { CalendarPlus, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { buttonClass } from "./ui";

function send(kind: "plan_open" | "plan_swap" | "plan_share" | "plan_calendar", subject: string) {
  const payload = JSON.stringify({ kind, subject });
  try {
    if (navigator.sendBeacon?.("/api/v1/usage", new Blob([payload], { type: "application/json" }))) return;
  } catch {
    // fall through
  }
  fetch("/api/v1/usage", { method: "POST", body: payload, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
}

export function PlanOpenBeacon({ subject }: { subject: string }) {
  useEffect(() => {
    if (document.visibilityState === "visible") {
      send("plan_open", subject);
      return;
    }
    const onShow = () => {
      if (document.visibilityState !== "visible") return;
      send("plan_open", subject);
      document.removeEventListener("visibilitychange", onShow);
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [subject]);
  return null;
}

export function PlanShareButton({ title, text, subject, label, copiedLabel }: { title: string; text?: string; subject: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    send("plan_share", subject);
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {
        // Cancelled or unsupported: copy the link.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt(label, url);
    }
  }
  return (
    <button type="button" onClick={share} className={buttonClass("secondary", "md")}>
      <Share2 aria-hidden className="size-4" />
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </button>
  );
}

export function PlanCalendarLink({ href, subject, label }: { href: string; subject: string; label: string }) {
  return (
    <a href={href} className={buttonClass("secondary", "md")} onClick={() => send("plan_calendar", subject)}>
      <CalendarPlus aria-hidden className="size-4" />
      {label}
    </a>
  );
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

/** 24-hour start control. Native time inputs follow the browser locale and can show AM or PM. */
export function PlanStartForm({
  day,
  dayValue,
  hour,
  minute,
  needTime,
  syning,
  labels,
}: {
  day: string;
  dayValue: string;
  hour: string;
  minute: string;
  needTime: boolean;
  syning: string | null;
  labels: { day: string; start: string; apply: string; needTime: string; hour: string; minute: string };
}) {
  const [pickedHour, setPickedHour] = useState(hour);
  const [pickedMinute, setPickedMinute] = useState(minute);
  const [missing, setMissing] = useState(false);
  const byrjar = pickedHour && pickedMinute ? `${pickedHour}:${pickedMinute}` : "";
  return (
    <form
      className="mt-4 flex flex-wrap items-end gap-3"
      method="get"
      onSubmit={(event) => {
        if (needTime && !byrjar) {
          event.preventDefault();
          setMissing(true);
        }
      }}
    >
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {labels.day}
        <input className="min-h-12 rounded-sm border border-line-strong bg-paper-2 px-3" type="text" name="dagur" inputMode="numeric" placeholder="21.12.2026" defaultValue={dayValue} />
      </label>
      <fieldset className="flex flex-col gap-1 text-sm font-semibold">
        <legend>{labels.start}</legend>
        <span className="flex gap-2">
          <select aria-label={labels.hour} className="min-h-12 rounded-sm border border-line-strong bg-paper-2 px-3" value={pickedHour} onChange={(event) => setPickedHour(event.target.value)} required={needTime}>
            <option value="">--</option>
            {HOURS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
          <select aria-label={labels.minute} className="min-h-12 rounded-sm border border-line-strong bg-paper-2 px-3" value={pickedMinute} onChange={(event) => setPickedMinute(event.target.value)} required={needTime}>
            <option value="">--</option>
            {MINUTES.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </span>
      </fieldset>
      <input type="hidden" name="byrjar" value={byrjar} />
      {syning ? <input type="hidden" name="syning" value={syning} /> : null}
      <button type="submit" className={buttonClass("secondary", "md")}>
        {labels.apply}
      </button>
      {missing ? (
        <p role="alert" className="w-full font-semibold">
          {labels.needTime}
        </p>
      ) : null}
      <span className="sr-only">{day}</span>
    </form>
  );
}

/** A cached default plan must not keep yesterday after midnight in Reykjavik. */
export function PlanDayGuard({ day, lastDay }: { day: string; lastDay: string }) {
  useEffect(() => {
    if (window.location.search) return;
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Atlantic/Reykjavik", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    if (day < today && today <= lastDay) window.location.replace(`${window.location.pathname}?dagur=${today}`);
  }, [day, lastDay]);
  return null;
}

export function PlanSwapLink({ href, subject, label }: { href: string; subject: string; label: string }) {
  return (
    <a href={href} className={buttonClass("secondary", "md", "min-h-12 w-full")} onClick={() => send("plan_swap", subject)}>
      {label}
    </a>
  );
}
