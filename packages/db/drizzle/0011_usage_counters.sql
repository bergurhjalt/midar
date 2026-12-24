CREATE TABLE IF NOT EXISTS "usage_counters" (
	"day" date NOT NULL,
	"kind" text NOT NULL,
	"subject" text DEFAULT '' NOT NULL,
	"visitor" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usage_counters_day_kind_subject_visitor_pk" PRIMARY KEY("day","kind","subject","visitor")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "usage_counters_day_idx" ON "usage_counters" USING btree ("day");
