"use client";

import { useEffect, type ReactNode } from "react";

export type UsageKind = "plan_open" | "plan_swap" | "plan_share" | "plan_calendar" | "aurora_banner_view" | "aurora_spot_click" | "weather_line_view" | "last_chance_view" | "last_chance_click";

function send(kind: UsageKind, subject: string) {
  const payload = JSON.stringify({ kind, subject });
  try {
    if (navigator.sendBeacon?.("/api/v1/usage", new Blob([payload], { type: "application/json" }))) return;
  } catch {
    // fall through
  }
  fetch("/api/v1/usage", { method: "POST", body: payload, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
}

export function UsageBeacon({ kind, subject }: { kind: UsageKind; subject: string }) {
  useEffect(() => {
    const key = `midar-usage-${kind}-${subject}-${new Date().toISOString().slice(0, 10)}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {
      // Storage can be blocked; the server still counts once per visitor per day.
    }
    send(kind, subject);
  }, [kind, subject]);
  return null;
}

export function UsageLink({
  kind,
  subject,
  href,
  className,
  children,
}: {
  kind: UsageKind;
  subject: string;
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a href={href} className={className} rel="noreferrer" onClick={() => send(kind, subject)}>
      {children}
    </a>
  );
}
