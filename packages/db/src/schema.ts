import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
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
export const sourceKind = pgEnum("source_kind", ["event", "venue", "organizer"]);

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
    imageUrl: text("image_url"),
    /** Set when ingest created the venue without matching an existing one; cleared in the admin review queue. */
    needsReview: boolean("needs_review").notNull().default(false),
    /** "Óþekktur staður": stands in for a bare street address or a town name a source gave instead of a venue. Hidden from venue lists. */
    isPlaceholder: boolean("is_placeholder").notNull().default(false),
    ...timestamps,
  },
  (t) => [uniqueIndex("venues_slug_uq").on(t.slug), index("venues_city_idx").on(t.city), index("venues_needs_review_idx").on(t.needsReview)],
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
    ...timestamps,
  },
  (t) => [
    uniqueIndex("events_slug_uq").on(t.slug),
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
  (t) => [index("ingest_runs_source_started_idx").on(t.sourceName, t.startedAt)],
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
export type SourceKind = (typeof sourceKind.enumValues)[number];
