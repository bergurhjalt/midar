import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const eventStatus = pgEnum("event_status", ["scheduled", "cancelled", "postponed", "sold_out"]);
/**
 * What kind of thing a listing is, which decides its card and whether it belongs in day listings.
 * event: a one-off or short run (concert, play, talk). film: a cinema film with showtimes.
 * match: a sports fixture. exhibition: a long-running show open on many days. programme: a weekly
 * recurring session (library drop-in, open workshop). Exhibitions and programmes live in "Í gangi".
 */
export const eventKind = pgEnum("event_kind", ["event", "film", "match", "exhibition", "programme"]);
export const sport = pgEnum("sport", ["football", "handball", "basketball"]);
export const sourceKind = pgEnum("source_kind", ["event", "venue", "organizer"]);

/**
 * Every picture the site shows, downloaded once from its source, resized and stored (Vercel Blob in
 * production, a local folder in development) so cards never hotlink. `variants` are the stored sizes
 * (width, height, url); `dominant` is the average colour painted behind the image before it loads.
 */
export const images = pgTable(
  "images",
  {
    id: id(),
    /** Where the picture came from (the original URL). One row per source URL. */
    sourceUrl: text("source_url").notNull(),
    /** source (feed image), og (open graph of the organizer or ticket page), venue, crest, upload. */
    origin: text("origin").notNull().default("source"),
    status: text("status").notNull().default("ok"),
    width: integer("width"),
    height: integer("height"),
    /** #rrggbb */
    dominant: text("dominant"),
    variants: jsonb("variants").$type<{ w: number; h: number; url: string }[]>().notNull().default(sql`'[]'::jsonb`),
    bytes: integer("bytes"),
    contentType: text("content_type"),
    error: text("error"),
    attempts: integer("attempts").notNull().default(0),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** Attribution shown with the picture when its licence asks for one (Wikimedia Commons venue photos). */
    credit: text("credit"),
    /** The page the credit links to. */
    creditUrl: text("credit_url"),
  },
  (t) => [uniqueIndex("images_source_url_uq").on(t.sourceUrl), index("images_status_idx").on(t.status)],
);

/**
 * The last answer an outside link gave the weekly checks (restaurant booking pages, source pictures).
 * The crons work oldest-checked first inside their time budget and carry on next run from here.
 */
export const linkChecks = pgTable(
  "link_checks",
  {
    url: text("url").primaryKey(),
    /** booking or image. */
    kind: text("kind").notNull(),
    /** HTTP status, 0 when there was no answer in time. */
    status: integer("status").notNull(),
    ok: boolean("ok").notNull(),
    prevStatus: integer("prev_status"),
    prevOk: boolean("prev_ok"),
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("link_checks_kind_checked_idx").on(t.kind, t.checkedAt)],
);

/** Nominatim answers, so the same address is never asked twice. */
export const geocodeCache = pgTable("geocode_cache", {
  query: text("query").primaryKey(),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  displayName: text("display_name"),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
});

export const venues = pgTable(
  "venues",
  {
    id: id(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    address: text("address"),
    postalCode: text("postal_code"),
    city: text("city"),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    url: text("url"),
    description: text("description"),
    /** Optional translations of an editorial venue description. Keys are language codes. */
    descriptionI18n: jsonb("description_i18n").$type<Partial<Record<string, string>>>(),
    imageUrl: text("image_url"),
    /** Stored copy of the venue photo (images). */
    imageId: uuid("image_id").references(() => images.id, { onDelete: "set null" }),
    /** Region slug for the "svæði" filter, derived from the town (see packages/ingest/src/regions.ts). */
    region: text("region"),
    /** ok: coordinates from a source or Nominatim; failed: Nominatim found nothing; null: not tried. */
    geocodeStatus: text("geocode_status"),
    geocodedAt: timestamp("geocoded_at", { withTimezone: true }),
    /** Wheelchair access, when a source says so. */
    accessible: boolean("accessible"),
    /** Set when ingest created the venue without matching an existing one; cleared in the admin review queue. */
    needsReview: boolean("needs_review").notNull().default(false),
    /** "Óþekktur staður": stands in for a bare street address or a town name a source gave instead of a venue. Hidden from venue lists. */
    isPlaceholder: boolean("is_placeholder").notNull().default(false),
    ...timestamps,
  },
  (t) => [uniqueIndex("venues_slug_uq").on(t.slug), index("venues_city_idx").on(t.city), index("venues_needs_review_idx").on(t.needsReview), index("venues_region_idx").on(t.region)],
);

/** A film, shared by every cinema showing it. Events of kind "film" point here. */
export const films = pgTable(
  "films",
  {
    id: id(),
    /** Normalised title, the identity across cinemas. */
    key: text("key").notNull(),
    title: text("title").notNull(),
    originalTitle: text("original_title"),
    runtimeMinutes: integer("runtime_minutes"),
    /** As the cinema states it: "Leyfð", "12", "16". */
    ageRating: text("age_rating"),
    genres: text("genres").array().notNull().default(sql`'{}'::text[]`),
    /** Icelandic dubbing ("ísl. tal"). */
    dubbed: boolean("dubbed").notNull().default(false),
    /** Subtitle language(s) when a cinema states them. */
    subtitles: text("subtitles"),
    posterImageId: uuid("poster_image_id").references(() => images.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [uniqueIndex("films_key_uq").on(t.key)],
);

/** A club or national team. Crests come from the federation's site. */
export const teams = pgTable(
  "teams",
  {
    id: id(),
    sport: sport("sport").notNull(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    /** Federation id (KSÍ team id, HSÍ club id, KKÍ team id). */
    externalId: text("external_id"),
    crestUrl: text("crest_url"),
    crestImageId: uuid("crest_image_id").references(() => images.id, { onDelete: "set null" }),
    national: boolean("national").notNull().default(false),
    ...timestamps,
  },
  (t) => [uniqueIndex("teams_sport_slug_uq").on(t.sport, t.slug), index("teams_external_idx").on(t.sport, t.externalId)],
);

export const organizers = pgTable(
  "organizers",
  {
    id: id(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    url: text("url"),
    email: text("email"),
    ...timestamps,
  },
  (t) => [uniqueIndex("organizers_slug_uq").on(t.slug)],
);

export const events = pgTable(
  "events",
  {
    id: id(),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    description: text("description"),
    imageUrl: text("image_url"),
    /** Miðasala / nánari upplýsingar. */
    url: text("url"),
    organizerId: uuid("organizer_id").references(() => organizers.id, { onDelete: "set null" }),
    /** Sjálfgefinn staður; occurrence getur yfirskrifað. */
    venueId: uuid("venue_id").references(() => venues.id, { onDelete: "set null" }),
    status: eventStatus("status").notNull().default("scheduled"),
    /** Verð í ISK (heilar krónur). */
    priceMin: integer("price_min"),
    priceMax: integer("price_max"),
    isFree: boolean("is_free").notNull().default(false),
    /** Source-provided popularity signal (e.g. tickets sold rank). Saves are added on top at query time. */
    popularity: integer("popularity").notNull().default(0),
    /** Column names an admin has edited. Ingest never writes these again until the lock is cleared. */
    lockedFields: text("locked_fields").array().notNull().default(sql`'{}'::text[]`),
    /** Dev seed data; hidden from the public site when HIDE_SEED_EVENTS is set. */
    isSeed: boolean("is_seed").notNull().default(false),
    /** English title, when a source listed the same event in English (or an admin set it). */
    titleEn: text("title_en"),
    /**
     * How much this event deserves a place in date rails, roughly -50..100. Ticketed beats free
     * one-off beats recurring programme; major venues and headline sources add; long exhibitions
     * and weekly library sessions subtract. Recomputed by ingest (see packages/ingest/src/importance.ts).
     */
    importance: integer("importance").notNull().default(0),
    /** "Val ritstjórnar": set when an admin pins the event to the top of the home page. */
    pinnedAt: timestamp("pinned_at", { withTimezone: true }),
    /** Card variant and listing bucket; see eventKind. Set by ingest (classifyEvents), admin-editable. */
    kind: eventKind("kind").notNull().default("event"),
    /** Stored copy of the picture shown on cards and the event page. */
    imageId: uuid("image_id").references(() => images.id, { onDelete: "set null" }),
    /** Minimum age when a source states one (18 for a club night, a film's rating). */
    ageMin: integer("age_min"),
    /** Wheelchair access, when a source says so. Null is unknown. */
    accessible: boolean("accessible"),
    /** For kind = film: the film shared with other cinemas. */
    filmId: uuid("film_id").references(() => films.id, { onDelete: "set null" }),
    /** For exhibitions and programmes: the first and last day on the programme ("Opið til 14. des."). */
    rangeStart: date("range_start"),
    rangeEnd: date("range_end"),
    /** For programmes: the human cadence, e.g. "Vikulega, mið. kl. 17:00". */
    recurrence: text("recurrence"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("events_slug_uq").on(t.slug),
    index("events_kind_idx").on(t.kind),
    index("events_film_idx").on(t.filmId),
    index("events_pinned_idx").on(t.pinnedAt),
    index("events_is_seed_idx").on(t.isSeed),
    index("events_organizer_idx").on(t.organizerId),
    index("events_venue_idx").on(t.venueId),
  ],
);

export const eventOccurrences = pgTable(
  "event_occurrences",
  {
    id: id(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    /**
     * The source gave a date and no clock time (an exhibition day, one day of a run). Set by ingest
     * only when the source says so; starts_at is then that day at 00:00 and no time is shown. A real
     * 00:00 start has all_day = false and shows "00:00".
     */
    allDay: boolean("all_day").notNull().default(false),
    /** Ef null gildir events.venue_id. */
    venueId: uuid("venue_id").references(() => venues.id, { onDelete: "set null" }),
    status: eventStatus("status").notNull().default("scheduled"),
    /** ISK, whole krónur. 0 means free. */
    priceMin: integer("price_min"),
    priceMax: integer("price_max"),
    ticketUrl: text("ticket_url"),
    soldOut: boolean("sold_out").notNull().default(false),
    /** When ticket sales open. Null means unknown or already on sale. */
    onSaleAt: timestamp("on_sale_at", { withTimezone: true }),
    /** Bumped every time an ingest run sees this occurrence; used to cancel stale ones. */
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    ...timestamps,
  },
  (t) => [
    // Sama sýning á sama tíma er bara til einu sinni (ingest upsert-ar á þessu).
    uniqueIndex("event_occurrences_event_start_uq").on(t.eventId, t.startsAt),
    index("event_occurrences_starts_at_idx").on(t.startsAt),
    index("event_occurrences_status_starts_at_idx").on(t.status, t.startsAt),
    index("event_occurrences_on_sale_at_idx").on(t.onSaleAt),
    check("event_occurrences_ends_after_start", sql`${t.endsAt} is null or ${t.endsAt} >= ${t.startsAt}`),
  ],
);

/**
 * Which sources list an occurrence. A merged event hears from several sources (tix and Hvirfill for
 * one concert), and a source's run may cancel only the showings it stopped listing itself: an
 * occurrence is cancelled when its last source drops it. last_seen_at is per source.
 */
export const occurrenceSources = pgTable(
  "occurrence_sources",
  {
    occurrenceId: uuid("occurrence_id")
      .notNull()
      .references(() => eventOccurrences.id, { onDelete: "cascade" }),
    sourceName: text("source_name").notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.occurrenceId, t.sourceName] }), index("occurrence_sources_source_idx").on(t.sourceName, t.lastSeenAt)],
);

/** Structured fixture data for events of kind "match". One row per match event. */
export const matches = pgTable(
  "matches",
  {
    eventId: uuid("event_id")
      .primaryKey()
      .references(() => events.id, { onDelete: "cascade" }),
    sport: sport("sport").notNull(),
    competition: text("competition"),
    /** Slug of the competition, for grouping and the league filter. */
    competitionKey: text("competition_key"),
    homeTeamId: uuid("home_team_id").references(() => teams.id, { onDelete: "set null" }),
    awayTeamId: uuid("away_team_id").references(() => teams.id, { onDelete: "set null" }),
    homeScore: integer("home_score"),
    awayScore: integer("away_score"),
    /** scheduled, finished, postponed. */
    result: text("result").notNull().default("scheduled"),
    round: text("round"),
    national: boolean("national").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  (t) => [index("matches_sport_competition_idx").on(t.sport, t.competitionKey), index("matches_home_idx").on(t.homeTeamId), index("matches_away_idx").on(t.awayTeamId)],
);

export const categories = pgTable(
  "categories",
  {
    id: id(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    parentId: uuid("parent_id").references((): AnyPgColumn => categories.id, { onDelete: "set null" }),
    description: text("description"),
    imageUrl: text("image_url"),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [uniqueIndex("categories_slug_uq").on(t.slug)],
);

export const eventCategories = pgTable(
  "event_categories",
  {
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.eventId, t.categoryId] }),
    index("event_categories_category_idx").on(t.categoryId),
  ],
);

/**
 * Hvaðan færsla kom. (source, kind, external_id) er einkvæmt, svo ingest
 * flettir fyrst upp hér og uppfærir í stað þess að tvítaka.
 * Nákvæmlega einn af event_id / venue_id / organizer_id er settur og passar við kind.
 */
export const sources = pgTable(
  "sources",
  {
    id: id(),
    /** Source name, e.g. "tix.is". */
    sourceName: text("source_name").notNull(),
    kind: sourceKind("kind").notNull(),
    externalId: text("external_id").notNull(),
    eventId: uuid("event_id").references(() => events.id, { onDelete: "cascade" }),
    venueId: uuid("venue_id").references(() => venues.id, { onDelete: "cascade" }),
    organizerId: uuid("organizer_id").references(() => organizers.id, { onDelete: "cascade" }),
    url: text("url"),
    /** Hash af hráum gögnum; ef óbreytt má sleppa uppfærslu. */
    contentHash: text("content_hash"),
    raw: jsonb("raw"),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("sources_name_kind_external_uq").on(t.sourceName, t.kind, t.externalId),
    index("sources_event_idx").on(t.eventId),
    index("sources_venue_idx").on(t.venueId),
    index("sources_organizer_idx").on(t.organizerId),
    check("sources_exactly_one_target", sql`num_nonnulls(${t.eventId}, ${t.venueId}, ${t.organizerId}) = 1`),
    check(
      "sources_kind_matches_target",
      sql`(${t.kind} = 'event' and ${t.eventId} is not null) or (${t.kind} = 'venue' and ${t.venueId} is not null) or (${t.kind} = 'organizer' and ${t.organizerId} is not null)`,
    ),
  ],
);

/** Events saved by an anonymous device (cookie `midar_device`). No accounts. */
export const savedEvents = pgTable(
  "saved_events",
  {
    id: id(),
    deviceId: text("device_id").notNull(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("saved_events_device_event_uq").on(t.deviceId, t.eventId),
    index("saved_events_event_idx").on(t.eventId),
  ],
);

/** Old event slugs (from merged duplicates) and the event they now point to. Served as 301s. */
export const slugRedirects = pgTable(
  "slug_redirects",
  {
    fromSlug: text("from_slug").primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("slug_redirects_event_idx").on(t.eventId)],
);

export const ingestRunStatus = pgEnum("ingest_run_status", ["running", "ok", "failed"]);
export const ingestTrigger = pgEnum("ingest_trigger", ["cron", "manual", "cli"]);

/** One row per adapter run. Counts are events (not occurrences). */
export const ingestRuns = pgTable(
  "ingest_runs",
  {
    id: id(),
    sourceName: text("source_name").notNull(),
    trigger: ingestTrigger("trigger").notNull(),
    status: ingestRunStatus("status").notNull().default("running"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    /** Events the adapter produced. */
    fetched: integer("fetched").notNull().default(0),
    created: integer("created").notNull().default(0),
    updated: integer("updated").notNull().default(0),
    /** Unchanged since last run (content hash matched). */
    skipped: integer("skipped").notNull().default(0),
    /** Events the adapter or upsert rejected; details in log. */
    failed: integer("failed").notNull().default(0),
    /** Future occurrences cancelled because the source stopped listing them. */
    cancelled: integer("cancelled").notNull().default(0),
    /** Events merged into another event as duplicates. */
    merged: integer("merged").notNull().default(0),
    /** HTTP requests made. */
    requests: integer("requests").notNull().default(0),
    error: text("error"),
    /** Last N log lines. */
    log: jsonb("log").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  },
  (t) => [
    index("ingest_runs_source_started_idx").on(t.sourceName, t.startedAt),
    // One running run per source, so a manual run and the cron cannot overlap (runner.ts claimRun).
    uniqueIndex("ingest_runs_one_running_uq").on(t.sourceName).where(sql`${t.status} = 'running'`),
  ],
);

export const duplicateStatus = pgEnum("duplicate_status", ["pending", "merged", "dismissed"]);

/**
 * Two events that look like the same event from different sources. High-confidence pairs are
 * merged automatically by ingest (status merged); the rest wait in the admin review queue.
 * event_id < duplicate_id (as text) so a pair is stored once.
 */
export const eventDuplicates = pgTable(
  "event_duplicates",
  {
    id: id(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    duplicateId: uuid("duplicate_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    /** 0..1 similarity. */
    score: doublePrecision("score").notNull(),
    reason: text("reason").notNull(),
    status: duplicateStatus("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("event_duplicates_pair_uq").on(t.eventId, t.duplicateId),
    index("event_duplicates_status_idx").on(t.status),
    check("event_duplicates_ordered", sql`${t.eventId} < ${t.duplicateId}`),
  ],
);

export const signalKind = pgEnum("signal_kind", ["view", "save", "ticket_click"]);

/**
 * Privacy-friendly popularity signals. One row per (event, kind, visitor, day); `visitor` is a
 * truncated sha256 of the device id and the day, so rows from different days cannot be linked to
 * each other or back to a device. No IP, no user agent. Rows older than 30 days are deleted.
 */
export const eventSignals = pgTable(
  "event_signals",
  {
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    kind: signalKind("kind").notNull(),
    visitor: text("visitor").notNull(),
    day: date("day").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.eventId, t.kind, t.visitor, t.day] }),
    index("event_signals_day_idx").on(t.day),
  ],
);

/**
 * First-party usage counts for plan pages. One row per (day, kind, subject, visitor).
 * `visitor` is the same daily keyed hash as event_signals. No IP, no user agent, no cookie.
 * Rows older than 400 days are deleted. `subject` is empty when the count has no subject.
 */
export const usageCounters = pgTable(
  "usage_counters",
  {
    day: date("day").notNull(),
    kind: text("kind").notNull(),
    subject: text("subject").notNull().default(""),
    visitor: text("visitor").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.day, t.kind, t.subject, t.visitor] }), index("usage_counters_day_idx").on(t.day)],
);

/** A festival with its own page, schedule and calendar feed. Events are linked by hand or by keyword. */
export const festivals = pgTable(
  "festivals",
  {
    id: id(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on").notNull(),
    heroImageUrl: text("hero_image_url"),
    description: text("description"),
    /** Optional translations of the editorial festival description. Keys are language codes. */
    descriptionI18n: jsonb("description_i18n").$type<Partial<Record<string, string>>>(),
    url: text("url"),
    /** Case-insensitive regex; "Tengja sjálfkrafa" links events in the date range whose title or description match. */
    matchPattern: text("match_pattern"),
    ...timestamps,
  },
  (t) => [uniqueIndex("festivals_slug_uq").on(t.slug), check("festivals_dates", sql`${t.endsOn} >= ${t.startsOn}`)],
);

export const festivalEvents = pgTable(
  "festival_events",
  {
    festivalId: uuid("festival_id")
      .notNull()
      .references(() => festivals.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    /** Off-venue: a side programme event outside the festival's own venues. */
    offVenue: boolean("off_venue").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.festivalId, t.eventId] }), index("festival_events_event_idx").on(t.eventId)],
);

/** An email address that asked for something (digest, follows). Confirmed by clicking a link; no passwords. */
export const emailContacts = pgTable(
  "email_contacts",
  {
    id: id(),
    /** Lower-cased. */
    email: text("email").notNull(),
    locale: text("locale").notNull().default("is"),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("email_contacts_email_uq").on(t.email)],
);

export const digestRegion = pgEnum("digest_region", ["hofudborgarsvaedid", "akureyri", "allt"]);

/** "Helgin": the Thursday weekend digest. Active once the contact has confirmed. */
export const digestSubscriptions = pgTable("digest_subscriptions", {
  contactId: uuid("contact_id")
    .primaryKey()
    .references(() => emailContacts.id, { onDelete: "cascade" }),
  region: digestRegion("region").notNull().default("hofudborgarsvaedid"),
  active: boolean("active").notNull().default(true),
  /** Double opt-in: null until the link in the confirmation email is clicked. */
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const followKind = pgEnum("follow_kind", ["venue", "category", "organizer"]);

/** Follow a venue, category or organizer by email. Alerts when something new from it goes on sale. */
export const follows = pgTable(
  "follows",
  {
    id: id(),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => emailContacts.id, { onDelete: "cascade" }),
    kind: followKind("kind").notNull(),
    targetId: uuid("target_id").notNull(),
    /** Events that went on sale before this were already reported (or predate the follow). */
    notifiedUntil: timestamp("notified_until", { withTimezone: true }).notNull().defaultNow(),
    /** Null until the link in the confirmation email is clicked. */
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("follows_contact_target_uq").on(t.contactId, t.kind, t.targetId), index("follows_target_idx").on(t.kind, t.targetId)],
);

/**
 * Every email the site produced. With the log provider (the only one until a real provider is
 * connected) this is the outbox: nothing leaves the server. `dedupe_key` stops a cron rerun from
 * sending the same digest or alert twice.
 */
export const emailLog = pgTable(
  "email_log",
  {
    id: id(),
    to: text("to").notNull(),
    subject: text("subject").notNull(),
    kind: text("kind").notNull(),
    html: text("html").notNull(),
    text: text("text").notNull(),
    provider: text("provider").notNull(),
    status: text("status").notNull(),
    dedupeKey: text("dedupe_key"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("email_log_dedupe_uq").on(t.dedupeKey), index("email_log_created_idx").on(t.createdAt)],
);

/** "Við förum": 1 to 5 events someone picked to share. The id is the short code in the URL. */
export const plans = pgTable("plans", {
  id: text("id").primaryKey(),
  title: text("title"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const planEvents = pgTable(
  "plan_events",
  {
    planId: text("plan_id")
      .notNull()
      .references(() => plans.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
  },
  (t) => [primaryKey({ columns: [t.planId, t.eventId] })],
);

const bytea = customType<{ data: Buffer; driverData: Buffer | string }>({
  dataType: () => "bytea",
  // Hex literal: works the same over neon-http and node-postgres.
  toDriver: (b) => `\\x${b.toString("hex")}`,
  fromDriver: (v) => (typeof v === "string" ? Buffer.from(v.replace(/^\\x/, ""), "hex") : Buffer.from(v)),
});

/** Images uploaded with organizer submissions, served from /api/v1/uploads/<id>. Small (≤ 3 MB). */
export const uploads = pgTable("uploads", {
  id: id(),
  contentType: text("content_type").notNull(),
  bytes: bytea("bytes").notNull(),
  size: integer("size").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const submissionStatus = pgEnum("submission_status", ["pending", "approved", "rejected"]);

/** Organizer submissions from /senda-inn (no account). Approved ones become events with source "submitted". */
export const submissions = pgTable(
  "submissions",
  {
    id: id(),
    status: submissionStatus("status").notNull().default("pending"),
    title: text("title").notNull(),
    description: text("description"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    venueName: text("venue_name").notNull(),
    venueAddress: text("venue_address"),
    city: text("city"),
    ticketUrl: text("ticket_url"),
    priceMin: integer("price_min"),
    priceMax: integer("price_max"),
    isFree: boolean("is_free").notNull().default(false),
    categorySlug: text("category_slug"),
    uploadId: uuid("upload_id").references(() => uploads.id, { onDelete: "set null" }),
    organizerName: text("organizer_name").notNull(),
    contactEmail: text("contact_email").notNull(),
    /** Hash of device id + day, for rate limiting only. */
    submitter: text("submitter"),
    eventId: uuid("event_id").references(() => events.id, { onDelete: "set null" }),
    reviewNote: text("review_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  },
  (t) => [index("submissions_status_idx").on(t.status, t.createdAt)],
);

export const venuesRelations = relations(venues, ({ many }) => ({
  events: many(events),
  occurrences: many(eventOccurrences),
}));

export const organizersRelations = relations(organizers, ({ many }) => ({
  events: many(events),
}));

export const eventsRelations = relations(events, ({ one, many }) => ({
  organizer: one(organizers, { fields: [events.organizerId], references: [organizers.id] }),
  venue: one(venues, { fields: [events.venueId], references: [venues.id] }),
  occurrences: many(eventOccurrences),
  categories: many(eventCategories),
  sources: many(sources),
  saves: many(savedEvents),
}));

export const savedEventsRelations = relations(savedEvents, ({ one }) => ({
  event: one(events, { fields: [savedEvents.eventId], references: [events.id] }),
}));

export const eventOccurrencesRelations = relations(eventOccurrences, ({ one }) => ({
  event: one(events, { fields: [eventOccurrences.eventId], references: [events.id] }),
  venue: one(venues, { fields: [eventOccurrences.venueId], references: [venues.id] }),
}));

export const categoriesRelations = relations(categories, ({ one, many }) => ({
  parent: one(categories, {
    fields: [categories.parentId],
    references: [categories.id],
    relationName: "category_parent",
  }),
  children: many(categories, { relationName: "category_parent" }),
  events: many(eventCategories),
}));

export const eventCategoriesRelations = relations(eventCategories, ({ one }) => ({
  event: one(events, { fields: [eventCategories.eventId], references: [events.id] }),
  category: one(categories, { fields: [eventCategories.categoryId], references: [categories.id] }),
}));

export const sourcesRelations = relations(sources, ({ one }) => ({
  event: one(events, { fields: [sources.eventId], references: [events.id] }),
  venue: one(venues, { fields: [sources.venueId], references: [venues.id] }),
  organizer: one(organizers, { fields: [sources.organizerId], references: [organizers.id] }),
}));

export type Venue = typeof venues.$inferSelect;
export type NewVenue = typeof venues.$inferInsert;
export type Organizer = typeof organizers.$inferSelect;
export type NewOrganizer = typeof organizers.$inferInsert;
export type Event = typeof events.$inferSelect;
export type NewEvent = typeof events.$inferInsert;
export type EventOccurrence = typeof eventOccurrences.$inferSelect;
export type NewEventOccurrence = typeof eventOccurrences.$inferInsert;
export type Category = typeof categories.$inferSelect;
export type Source = typeof sources.$inferSelect;
export type SavedEvent = typeof savedEvents.$inferSelect;
export type IngestRun = typeof ingestRuns.$inferSelect;
export type IngestRunStatus = (typeof ingestRunStatus.enumValues)[number];
export type IngestTrigger = (typeof ingestTrigger.enumValues)[number];
export type EventDuplicate = typeof eventDuplicates.$inferSelect;
export type SlugRedirect = typeof slugRedirects.$inferSelect;
export type EventStatus = (typeof eventStatus.enumValues)[number];
export type EventKind = (typeof eventKind.enumValues)[number];
export type Sport = (typeof sport.enumValues)[number];
export type StoredImage = typeof images.$inferSelect;
export type ImageVariant = { w: number; h: number; url: string };
export type Film = typeof films.$inferSelect;
export type Team = typeof teams.$inferSelect;
export type Match = typeof matches.$inferSelect;
export type Festival = typeof festivals.$inferSelect;
export type Submission = typeof submissions.$inferSelect;
export type DigestRegion = (typeof digestRegion.enumValues)[number];
export type FollowKind = (typeof followKind.enumValues)[number];
export type SignalKind = (typeof signalKind.enumValues)[number];
export type SourceKind = (typeof sourceKind.enumValues)[number];
