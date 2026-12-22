CREATE TABLE "link_checks" (
	"url" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"status" integer NOT NULL,
	"ok" boolean NOT NULL,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "occurrence_sources" (
	"occurrence_id" uuid NOT NULL,
	"source_name" text NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "occurrence_sources_occurrence_id_source_name_pk" PRIMARY KEY("occurrence_id","source_name")
);
--> statement-breakpoint
ALTER TABLE "event_occurrences" ADD COLUMN "all_day" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "occurrence_sources" ADD CONSTRAINT "occurrence_sources_occurrence_id_event_occurrences_id_fk" FOREIGN KEY ("occurrence_id") REFERENCES "public"."event_occurrences"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "link_checks_kind_checked_idx" ON "link_checks" USING btree ("kind","checked_at");--> statement-breakpoint
CREATE INDEX "occurrence_sources_source_idx" ON "occurrence_sources" USING btree ("source_name","last_seen_at");--> statement-breakpoint
-- Backfill all_day: a 00:00 start stays all-day only when it came from a source that can list a date
-- without a clock time. Ticket sellers, cinemas, venues and Iceland Airwaves always give a time, so a
-- 00:00 start from them is a real midnight start. The next ingest of each source rewrites the flag
-- from the source itself (the content hash version was bumped so no event takes the unchanged path).
UPDATE "event_occurrences" o SET "all_day" = true
WHERE (o."starts_at" AT TIME ZONE 'UTC')::time = '00:00'
  AND EXISTS (
    SELECT 1 FROM "sources" s
    WHERE s."event_id" = o."event_id" AND s."kind" = 'event'
      AND s."source_name" IN ('grapevine.is', 'menning.kopavogur.is', 'visitakureyri.is', 'northiceland.is', 'westfjords.is', 'west.is', 'south.is', 'east.is', 'visitreykjanes.is', 'hsi.is', 'kki.is')
  );--> statement-breakpoint
-- Backfill occurrence_sources: every live or recent occurrence is linked to every source of its event.
-- That is a superset for merged events; each source's next complete run drops the links it no longer
-- lists, and an occurrence is cancelled only when its last link is gone.
INSERT INTO "occurrence_sources" ("occurrence_id", "source_name", "last_seen_at")
SELECT o."id", s."source_name", o."last_seen_at"
FROM "event_occurrences" o
JOIN "sources" s ON s."event_id" = o."event_id" AND s."kind" = 'event'
WHERE o."status" <> 'cancelled' AND o."starts_at" > now() - interval '1 day'
ON CONFLICT DO NOTHING;--> statement-breakpoint
-- A run that died (function timeout) stays "running" forever; close those before the one-running index.
UPDATE "ingest_runs" SET "status" = 'failed', "finished_at" = coalesce("finished_at", now()), "error" = coalesce("error", 'Keyrslan stöðvaðist án niðurstöðu')
WHERE "status" = 'running'
  AND ("started_at" < now() - interval '15 minutes'
    OR "id" NOT IN (SELECT DISTINCT ON ("source_name") "id" FROM "ingest_runs" WHERE "status" = 'running' ORDER BY "source_name", "started_at" DESC));--> statement-breakpoint
CREATE UNIQUE INDEX "ingest_runs_one_running_uq" ON "ingest_runs" USING btree ("source_name") WHERE "ingest_runs"."status" = 'running';