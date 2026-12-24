#!/usr/bin/env node
/**
 * Fails when a migration is destructive, unless the file name ends in _destructive.sql.
 * 0003_source_name.sql already ran on production and cannot be renamed: a new tag would
 * apply DROP again. It is the only historical exception.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = join(dirname(fileURLToPath(import.meta.url)), "../drizzle");
const HISTORICAL = new Set(["0003_source_name.sql"]);

const RULES = [
  { name: "DROP", re: /\bDROP\b/i },
  { name: "TRUNCATE", re: /\bTRUNCATE\b/i },
  { name: "RENAME", re: /\bRENAME\s+(TO|COLUMN|CONSTRAINT)\b/i },
  { name: "ALTER TYPE", re: /\bALTER\s+(?:TABLE\s+\S+\s+)?(?:ALTER\s+COLUMN\s+\S+\s+)?(?:SET\s+DATA\s+)?TYPE\b/i },
  { name: "DROP DEFAULT", re: /\bDROP\s+DEFAULT\b/i },
];

const files = readdirSync(dir).filter((name) => name.endsWith(".sql")).sort();
const failures = [];

for (const name of files) {
  if (name.endsWith("_destructive.sql") || HISTORICAL.has(name)) continue;
  const sql = readFileSync(join(dir, name), "utf8")
    .split("\n")
    .map((line) => line.replace(/--.*$/, ""))
    .join("\n");
  for (const rule of RULES) {
    if (rule.re.test(sql)) failures.push(`${name}: ${rule.name}`);
  }
}

if (failures.length) {
  console.error("Destructive migration statements are not allowed:");
  for (const line of failures) console.error(`  ${line}`);
  console.error("Rename the file to *_destructive.sql only after a separate owner decision.");
  process.exit(1);
}

console.log(`migrations: ${files.length} files checked, additive only`);
