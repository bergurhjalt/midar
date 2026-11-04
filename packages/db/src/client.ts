import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type Database = NeonHttpDatabase<typeof schema>;

let cached: Database | undefined;

/** A plain Postgres on this machine (local dev copy) rather than Neon's HTTP endpoint. */
export function isLocalDatabaseUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

/**
 * Lazy so import/build work without DATABASE_URL; throws on first use.
 * Neon over HTTP in production; node-postgres for a localhost URL, so development can run
 * against a local copy instead of the production branch. Both drivers return `{ rows }` from
 * `execute()`, which is all the code relies on, so one type covers both.
 */
export function getDb(): Database {
  if (cached) return cached;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL vantar (sjá .env.example í rót).");
  cached = isLocalDatabaseUrl(url)
    ? (drizzlePg(new Pool({ connectionString: url, max: 5 }), { schema }) as unknown as Database)
    : drizzle(neon(url), { schema });
  return cached;
}
