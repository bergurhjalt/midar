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

export function PlanSwapLink({ href, subject, label }: { href: string; subject: string; label: string }) {
  return (
    <a href={href} className={buttonClass("secondary", "md", "min-h-12 w-full")} onClick={() => send("plan_swap", subject)}>
      {label}
    </a>
  );
}
