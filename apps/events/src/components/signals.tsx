"use client";

import { useEffect, type ComponentPropsWithoutRef } from "react";

function send(eventId: string, kind: "view" | "ticket_click") {
  const payload = JSON.stringify({ eventId, kind });
  try {
    if (navigator.sendBeacon?.("/api/v1/signals", new Blob([payload], { type: "application/json" }))) return;
  } catch {
    // fall through
  }
  fetch("/api/v1/signals", { method: "POST", body: payload, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
}

/** Counts one detail view per page load (the server keeps one per visitor per day). */
export function ViewBeacon({ eventId }: { eventId: string }) {
  useEffect(() => {
    // Prerendered or background tabs do not count until they are shown.
    if (document.visibilityState === "visible") {
      send(eventId, "view");
      return;
    }
    const onShow = () => {
      if (document.visibilityState !== "visible") return;
      send(eventId, "view");
      document.removeEventListener("visibilitychange", onShow);
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [eventId]);
  return null;
}

/** An outbound ticket link that records a ticket click. */
export function TicketLink({ eventId, onClick, ...props }: ComponentPropsWithoutRef<"a"> & { eventId: string }) {
  return (
    <a
      {...props}
      onClick={(e) => {
        send(eventId, "ticket_click");
        onClick?.(e);
      }}
    />
  );
}
