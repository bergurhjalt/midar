CREATE TABLE "saved_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"device_id" text NOT NULL,
	"event_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "categories" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "categories" ADD COLUMN "image_url" text;--> statement-breakpoint
ALTER TABLE "categories" ADD COLUMN "sort_order" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "event_occurrences" ADD COLUMN "price_min" integer;--> statement-breakpoint
ALTER TABLE "event_occurrences" ADD COLUMN "price_max" integer;--> statement-breakpoint
ALTER TABLE "event_occurrences" ADD COLUMN "ticket_url" text;--> statement-breakpoint
ALTER TABLE "event_occurrences" ADD COLUMN "sold_out" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "event_occurrences" ADD COLUMN "on_sale_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "event_occurrences" ADD COLUMN "last_seen_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "popularity" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "sources" ADD COLUMN "source_name" text;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "image_url" text;--> statement-breakpoint
ALTER TABLE "saved_events" ADD CONSTRAINT "saved_events_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "saved_events_device_event_uq" ON "saved_events" USING btree ("device_id","event_id");--> statement-breakpoint
CREATE INDEX "saved_events_event_idx" ON "saved_events" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "event_occurrences_status_starts_at_idx" ON "event_occurrences" USING btree ("status","starts_at");--> statement-breakpoint
CREATE INDEX "event_occurrences_on_sale_at_idx" ON "event_occurrences" USING btree ("on_sale_at");--> statement-breakpoint
CREATE INDEX "venues_city_idx" ON "venues" USING btree ("city");