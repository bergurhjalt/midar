ALTER TABLE "festivals" ADD COLUMN IF NOT EXISTS "description_i18n" jsonb;
--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN IF NOT EXISTS "description_i18n" jsonb;
