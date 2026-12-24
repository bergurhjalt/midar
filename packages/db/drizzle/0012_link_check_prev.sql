ALTER TABLE "link_checks" ADD COLUMN IF NOT EXISTS "prev_status" integer;
--> statement-breakpoint
ALTER TABLE "link_checks" ADD COLUMN IF NOT EXISTS "prev_ok" boolean;
