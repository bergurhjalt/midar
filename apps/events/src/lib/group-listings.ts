import type { EventSummary } from "@/server/data/events";

/** Title key used to decide that two cards are the same work on the same day. */
export function normalizeTitle(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("is")
    .replace(/[^a-z0-9áðéíóúýþæö]+/gi, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function listingDay(event: Pick<EventSummary, "nextStart">, day?: string): string {
  if (day) return day;
  return new Date(event.nextStart.getTime() - 4 * 3_600_000).toISOString().slice(0, 10);
}

export function listingKey(event: Pick<EventSummary, "title" | "nextStart">, day?: string): string {
  return `${normalizeTitle(event.title)}|${listingDay(event, day)}`;
}

/**
 * One card per work and day. Showtimes and cinemas from the separate listings are merged onto
 * the first card, so a film is not repeated once per cinema or once per showing.
 */
export function groupListings(events: EventSummary[], day?: string): EventSummary[] {
  const groups = new Map<string, EventSummary>();
  for (const event of events) {
    const key = listingKey(event, day);
    const current = groups.get(key);
    if (!current) {
      groups.set(key, {
        ...event,
        starts: [...event.starts],
        venueNames: event.venueName ? [event.venueName] : [],
      });
      continue;
    }
    const starts = [...current.starts, ...event.starts].sort((a, b) => a.getTime() - b.getTime());
    const uniqueStarts = [...new Map(starts.map((start) => [start.toISOString(), start])).values()];
    const venueNames = [...(current.venueNames ?? []), event.venueName].filter((name): name is string => Boolean(name));
    groups.set(key, {
      ...current,
      picture: current.picture ?? event.picture,
      starts: uniqueStarts.slice(0, 12),
      occurrenceCount: current.occurrenceCount + event.occurrenceCount,
      nextStart: current.nextStart < event.nextStart ? current.nextStart : event.nextStart,
      venueName: [...new Set(venueNames)].join(" · "),
      venueNames: [...new Set(venueNames)],
      priceMin: [current.priceMin, event.priceMin].filter((n): n is number => typeof n === "number" && n > 0).sort((a, b) => a - b)[0] ?? current.priceMin,
      priceMax: [current.priceMax, event.priceMax].filter((n): n is number => typeof n === "number" && n > 0).sort((a, b) => b - a)[0] ?? current.priceMax,
    });
  }
  return [...groups.values()].map((event) => {
    const venues = event.venueNames ?? [];
    if (venues.length > 1 && event.picture?.fromVenue) return { ...event, picture: null };
    return event;
  });
}
