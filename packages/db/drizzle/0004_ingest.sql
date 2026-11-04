CREATE TYPE "public"."duplicate_status" AS ENUM('pending', 'merged', 'dismissed');--> statement-breakpoint
CREATE TYPE "public"."ingest_run_status" AS ENUM('running', 'ok', 'failed');--> statement-breakpoint
CREATE TYPE "public"."ingest_trigger" AS ENUM('cron', 'manual', 'cli');--> statement-breakpoint
CREATE TABLE "event_duplicates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"duplicate_id" uuid NOT NULL,
	"score" double precision NOT NULL,
	"reason" text NOT NULL,
	"status" "duplicate_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "event_duplicates_ordered" CHECK ("event_duplicates"."event_id" < "event_duplicates"."duplicate_id")
);
--> statement-breakpoint
CREATE TABLE "ingest_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_name" text NOT NULL,
	"trigger" "ingest_trigger" NOT NULL,
	"status" "ingest_run_status" DEFAULT 'running' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"fetched" integer DEFAULT 0 NOT NULL,
	"created" integer DEFAULT 0 NOT NULL,
	"updated" integer DEFAULT 0 NOT NULL,
	"skipped" integer DEFAULT 0 NOT NULL,
	"failed" integer DEFAULT 0 NOT NULL,
	"cancelled" integer DEFAULT 0 NOT NULL,
	"merged" integer DEFAULT 0 NOT NULL,
	"requests" integer DEFAULT 0 NOT NULL,
	"error" text,
	"log" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "locked_fields" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "is_seed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "needs_review" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "event_duplicates" ADD CONSTRAINT "event_duplicates_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_duplicates" ADD CONSTRAINT "event_duplicates_duplicate_id_events_id_fk" FOREIGN KEY ("duplicate_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "event_duplicates_pair_uq" ON "event_duplicates" USING btree ("event_id","duplicate_id");--> statement-breakpoint
CREATE INDEX "event_duplicates_status_idx" ON "event_duplicates" USING btree ("status");--> statement-breakpoint
CREATE INDEX "ingest_runs_source_started_idx" ON "ingest_runs" USING btree ("source_name","started_at");--> statement-breakpoint
CREATE INDEX "events_is_seed_idx" ON "events" USING btree ("is_seed");--> statement-breakpoint
CREATE INDEX "venues_needs_review_idx" ON "venues" USING btree ("needs_review");--> statement-breakpoint
UPDATE "events" SET "is_seed" = true WHERE "id" IN (SELECT "event_id" FROM "sources" WHERE "source_name" LIKE 'seed-%' AND "event_id" IS NOT NULL);--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
