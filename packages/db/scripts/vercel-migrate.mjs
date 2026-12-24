#!/usr/bin/env node
/**
 * Apply pending drizzle migrations. Skips when DATABASE_URL is unset.
 * Takes a Postgres advisory lock so two Vercel builds cannot migrate at once.
 * Never prints the connection string.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

const LOCK_KEY = 87201402;
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsFolder = join(root, "drizzle");

for (const name of ["../../.env", "../../.env.local"]) {
  const file = join(root, name);
  if (existsSync(file)) process.loadEnvFile(file);
}

function redact(value) {
  return String(value ?? "").replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, "[redacted]");
}

function journalTags() {
  const journal = JSON.parse(readFileSync(join(migrationsFolder, "meta/_journal.json"), "utf8"));
  return journal.entries.map((entry) => entry.tag);
}

async function appliedCount(client) {
  try {
    const result = await client.query("select count(*)::int as n from drizzle.__drizzle_migrations");
    return result.rows[0]?.n ?? 0;
  } catch {
    return 0;
  }
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.log("migrate: DATABASE_URL unset, skip");
    return;
  }

  const pool = new pg.Pool({ connectionString: url, max: 1 });
  const client = await pool.connect();
  let locked = false;
  try {
    await client.query("select pg_advisory_lock($1)", [LOCK_KEY]);
    locked = true;
    const before = await appliedCount(client);
    const db = drizzle(client);
    await migrate(db, { migrationsFolder });
    const after = await appliedCount(client);
    const tags = journalTags();
    const applied = tags.slice(before, after);
    if (applied.length === 0) console.log("migrate: no pending migrations");
    else for (const tag of applied) console.log(`migrate: applied ${tag}`);
  } catch (error) {
    console.error(`migrate: failed: ${redact(error instanceof Error ? error.message : error)}`);
    process.exitCode = 1;
  } finally {
    if (locked) {
      try {
        await client.query("select pg_advisory_unlock($1)", [LOCK_KEY]);
      } catch {
        // The connection is closing; the lock is released with the session.
      }
    }
    client.release();
    await pool.end();
  }
}

await main();
if (process.exitCode) process.exit(process.exitCode);
