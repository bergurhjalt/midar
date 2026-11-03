DROP INDEX "sources_source_kind_external_uq";--> statement-breakpoint
ALTER TABLE "sources" ALTER COLUMN "source_name" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "sources_name_kind_external_uq" ON "sources" USING btree ("source_name","kind","external_id");--> statement-breakpoint
ALTER TABLE "sources" DROP COLUMN "source";