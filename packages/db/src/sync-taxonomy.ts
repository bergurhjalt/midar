import { sql } from "drizzle-orm";
import { getDb, type Database } from "./client";
import { categories } from "./schema";
import { CATEGORY_TAXONOMY } from "./taxonomy";

/** Upsert the curated categories (name, description, image, order). Idempotent. */
export async function syncTaxonomy(db: Database = getDb()): Promise<number> {
  const rows = CATEGORY_TAXONOMY.map((c, i) => ({ ...c, sortOrder: i }));
  await db
    .insert(categories)
    .values(rows)
    .onConflictDoUpdate({
      target: categories.slug,
      set: {
        name: sql`excluded.name`,
        description: sql`excluded.description`,
        imageUrl: sql`excluded.image_url`,
        sortOrder: sql`excluded.sort_order`,
      },
    });
  return rows.length;
}
