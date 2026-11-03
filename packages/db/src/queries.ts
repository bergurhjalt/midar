import { and, asc, eq, gte, ne, sql } from "drizzle-orm";
import { getDb } from "./client";
import { eventOccurrences, events, venues, type EventStatus } from "./schema";

export type UpcomingEvent = {
  occurrenceId: string;
  eventId: string;
  title: string;
  slug: string;
  url: string | null;
  startsAt: Date;
  endsAt: Date | null;
  status: EventStatus;
  venueName: string | null;
  venueCity: string | null;
};

/** Næstu sýningar frá og með `from`, aflýstum sleppt. */
export async function getUpcomingEvents(limit = 20, from: Date = new Date()): Promise<UpcomingEvent[]> {
  return getDb()
    .select({
      occurrenceId: eventOccurrences.id,
      eventId: events.id,
      title: events.title,
      slug: events.slug,
      url: events.url,
      startsAt: eventOccurrences.startsAt,
      endsAt: eventOccurrences.endsAt,
      status: eventOccurrences.status,
      venueName: venues.name,
      venueCity: venues.city,
    })
    .from(eventOccurrences)
    .innerJoin(events, eq(events.id, eventOccurrences.eventId))
    // Staður sýningar ef settur, annars sjálfgefinn staður viðburðar.
    .leftJoin(venues, eq(venues.id, sql`coalesce(${eventOccurrences.venueId}, ${events.venueId})`))
    .where(
      and(
        gte(eventOccurrences.startsAt, from),
        ne(eventOccurrences.status, "cancelled"),
        ne(events.status, "cancelled"),
      ),
    )
    .orderBy(asc(eventOccurrences.startsAt))
    .limit(limit);
}
