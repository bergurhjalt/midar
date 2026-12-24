import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const dir = dirname(fileURLToPath(import.meta.url));
const drizzle = join(dir, "../drizzle");

describe("migration guard", () => {
  it("accepts the current additive migrations", () => {
    const result = spawnSync(process.execPath, [join(dir, "check-migrations.mjs")], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
  });

  it("keeps 0013 additive and idempotent", () => {
    const sql = readFileSync(join(drizzle, "0013_description_i18n.sql"), "utf8");
    assert.match(sql, /ADD COLUMN IF NOT EXISTS "description_i18n"/);
    assert.doesNotMatch(sql, /\bDROP\b|\bTRUNCATE\b|\bRENAME\b/i);
  });

  it("keeps 0011 and 0012 additive and idempotent", () => {
    const usage = readFileSync(join(drizzle, "0011_usage_counters.sql"), "utf8");
    const links = readFileSync(join(drizzle, "0012_link_check_prev.sql"), "utf8");
    assert.match(usage, /CREATE TABLE IF NOT EXISTS "usage_counters"/);
    assert.match(usage, /CREATE INDEX IF NOT EXISTS "usage_counters_day_idx"/);
    assert.doesNotMatch(usage, /\bDROP\b|\bTRUNCATE\b|\bRENAME\b/i);
    assert.match(links, /ADD COLUMN IF NOT EXISTS "prev_status"/);
    assert.match(links, /ADD COLUMN IF NOT EXISTS "prev_ok"/);
    assert.doesNotMatch(links, /\bDROP\b|\bTRUNCATE\b|\bRENAME\b/i);
  });
});
