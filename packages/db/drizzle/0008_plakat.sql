CREATE TYPE "public"."event_kind" AS ENUM('event', 'film', 'match', 'exhibition', 'programme');--> statement-breakpoint
CREATE TYPE "public"."sport" AS ENUM('football', 'handball', 'basketball');--> statement-breakpoint
CREATE TABLE "films" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"title" text NOT NULL,
	"original_title" text,
	"runtime_minutes" integer,
	"age_rating" text,
	"genres" text[] DEFAULT '{}'::text[] NOT NULL,
	"dubbed" boolean DEFAULT false NOT NULL,
	"subtitles" text,
	"poster_image_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "geocode_cache" (
	"query" text PRIMARY KEY NOT NULL,
	"lat" double precision,
	"lng" double precision,
	"display_name" text,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_url" text NOT NULL,
	"origin" text DEFAULT 'source' NOT NULL,
	"status" text DEFAULT 'ok' NOT NULL,
	"width" integer,
	"height" integer,
	"dominant" text,
	"variants" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"bytes" integer,
	"content_type" text,
	"error" text,
	"attempts" integer DEFAULT 0 NOT NULL,
	"fetched_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "matches" (
	"event_id" uuid PRIMARY KEY NOT NULL,
	"sport" "sport" NOT NULL,
	"competition" text,
	"competition_key" text,
	"home_team_id" uuid,
	"away_team_id" uuid,
	"home_score" integer,
	"away_score" integer,
	"result" text DEFAULT 'scheduled' NOT NULL,
	"round" text,
	"national" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sport" "sport" NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"external_id" text,
	"crest_url" text,
	"crest_image_id" uuid,
	"national" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "kind" "event_kind" DEFAULT 'event' NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "image_id" uuid;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "age_min" integer;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "accessible" boolean;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "film_id" uuid;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "range_start" date;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "range_end" date;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "recurrence" text;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "image_id" uuid;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "region" text;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "geocode_status" text;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "geocoded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "accessible" boolean;--> statement-breakpoint
ALTER TABLE "films" ADD CONSTRAINT "films_poster_image_id_images_id_fk" FOREIGN KEY ("poster_image_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_home_team_id_teams_id_fk" FOREIGN KEY ("home_team_id") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_away_team_id_teams_id_fk" FOREIGN KEY ("away_team_id") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teams" ADD CONSTRAINT "teams_crest_image_id_images_id_fk" FOREIGN KEY ("crest_image_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "films_key_uq" ON "films" USING btree ("key");--> statement-breakpoint
CREATE UNIQUE INDEX "images_source_url_uq" ON "images" USING btree ("source_url");--> statement-breakpoint
CREATE INDEX "images_status_idx" ON "images" USING btree ("status");--> statement-breakpoint
CREATE INDEX "matches_sport_competition_idx" ON "matches" USING btree ("sport","competition_key");--> statement-breakpoint
CREATE INDEX "matches_home_idx" ON "matches" USING btree ("home_team_id");--> statement-breakpoint
CREATE INDEX "matches_away_idx" ON "matches" USING btree ("away_team_id");--> statement-breakpoint
CREATE UNIQUE INDEX "teams_sport_slug_uq" ON "teams" USING btree ("sport","slug");--> statement-breakpoint
CREATE INDEX "teams_external_idx" ON "teams" USING btree ("sport","external_id");--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_image_id_images_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_film_id_films_id_fk" FOREIGN KEY ("film_id") REFERENCES "public"."films"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venues" ADD CONSTRAINT "venues_image_id_images_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "events_kind_idx" ON "events" USING btree ("kind");--> statement-breakpoint
CREATE INDEX "events_film_idx" ON "events" USING btree ("film_id");--> statement-breakpoint
CREATE INDEX "venues_region_idx" ON "venues" USING btree ("region");