import type { EventKind, EventStatus, Sport } from "@midar/db";

/** `sold_out` is a boolean on the occurrence now; the enum value is legacy and never written. */
export type IngestStatus = Exclude<EventStatus, "sold_out">;

/** A venue as a source describes it. Without externalId it is matched on name (see venues.ts). */
export type IngestVenue = {
  externalId?: string;
  name: string;
  address?: string;
  postalCode?: string;
  city?: string;
  lat?: number;
  lng?: number;
  url?: string;
  description?: string;
  imageUrl?: string;
  /** Wheelchair access when the source states it. */
  accessible?: boolean;
};

export type IngestOrganizer = {
  externalId?: string;
  name: string;
  url?: string;
  email?: string;
};

export type IngestOccurrence = {
  startsAt: Date;
  endsAt?: Date;
  /**
   * Set only when the source gives a date and no clock time (startsAt is then 00:00 that day). Never
   * guessed from the clock: a 00:00 start without this flag is a real midnight start.
   */
  allDay?: boolean;
  status?: IngestStatus;
  /** ISK, whole krónur. 0 means free. */
  priceMin?: number;
  priceMax?: number;
  ticketUrl?: string;
  soldOut?: boolean;
  /** When ticket sales open. */
  onSaleAt?: Date;
  /** Only when this showing is somewhere other than the event's main venue. */
  venue?: IngestVenue;
};

/** Film facts a cinema gives alongside the showtimes. */
export type IngestFilm = {
  originalTitle?: string;
  runtimeMinutes?: number;
  /** As the cinema states it: "Leyfð", "12", "16". */
  ageRating?: string;
  genres?: string[];
  /** Icelandic dubbing. */
  dubbed?: boolean;
  subtitles?: string;
};

/** One side of a fixture. */
export type IngestTeam = {
  name: string;
  /** Federation id. */
  externalId?: string;
  crestUrl?: string;
};

/** Fixture facts a federation gives. */
export type IngestMatch = {
  sport: Sport;
  competition?: string;
  round?: string;
  home: IngestTeam;
  away: IngestTeam;
  homeScore?: number;
  awayScore?: number;
  /** scheduled, finished, postponed. */
  result?: "scheduled" | "finished" | "postponed";
  national?: boolean;
};

/** Normalized shape every adapter returns. */
export type IngestEvent = {
  /** Source name, e.g. "tix.is". Stored as sources.source_name. */
  source: string;
  /** Stable identifier of the event at the source. */
  externalId: string;
  url?: string;
  title: string;
  /** English title when the source gives one alongside the Icelandic title. */
  titleEn?: string;
  description?: string;
  imageUrl?: string;
  status?: IngestStatus;
  /** Event-level price summary (ISK). Occurrence prices take precedence where set. */
  priceMin?: number;
  priceMax?: number;
  isFree?: boolean;
  popularity?: number;
  venue?: IngestVenue;
  organizer?: IngestOrganizer;
  /** Category slugs; created if missing. Name defaults to the slug. */
  categories?: { slug: string; name?: string }[];
  occurrences: IngestOccurrence[];
  /** Raw payload from the source, stored in sources.raw. Keep it small. */
  raw?: unknown;
  /** Festival slug (festivals.slug) this event belongs to, e.g. "iceland-airwaves-2026". Linked when that festival exists. */
  festival?: string;
  /** Dev seed data (hidden from the site with HIDE_SEED_EVENTS). */
  isSeed?: boolean;
  /**
   * What the listing is. Adapters set film and match; exhibitions and programmes are usually
   * recognised afterwards from the showings (classify.ts), but a source may say so directly.
   */
  kind?: EventKind;
  film?: IngestFilm;
  match?: IngestMatch;
  /** Minimum age when the source states one. */
  ageMin?: number;
  /** Wheelchair access when the source states it. */
  accessible?: boolean;
};

export type IngestResult = {
  eventId: string;
  created: boolean;
  unchanged: boolean;
  occurrences: number;
  /** Names of venues this event caused to be created (flagged for review unless seed). */
  venuesCreated: string[];
  /** Fields skipped because an admin edited them. */
  lockedSkipped: string[];
};

export type IngestRunSummary = {
  source: string;
  created: number;
  updated: number;
  unchanged: number;
  /** Future occurrences from this source that the run did not see, now marked cancelled. */
  cancelledOccurrences: number;
};
