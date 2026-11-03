-- Backfill for the sources.source -> sources.source_name rename (step B of 3).
UPDATE "sources" SET "source_name" = "source" WHERE "source_name" IS NULL;--> statement-breakpoint
-- Sold out is now a boolean on the occurrence; the enum value stays but is no longer written.
UPDATE "event_occurrences" SET "sold_out" = true, "status" = 'scheduled' WHERE "status" = 'sold_out';--> statement-breakpoint
UPDATE "events" SET "status" = 'scheduled' WHERE "status" = 'sold_out';--> statement-breakpoint
-- Accent-insensitive search ("tonleikar" finds "tónleikar").
CREATE EXTENSION IF NOT EXISTS unaccent;
