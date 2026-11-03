import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export type Database = NeonHttpDatabase<typeof schema>;

let cached: Database | undefined;

/** Lazy svo import/build virki án DATABASE_URL; kastar fyrst þegar DB er notaður. */
export function getDb(): Database {
  if (cached) return cached;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL vantar (sjá .env.example í rót).");
  cached = drizzle(neon(url), { schema });
  return cached;
}
