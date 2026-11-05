import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// Ein .env í rót monorepo-sins, plus .env.local (written by `vercel env pull`). Shell variables win.
for (const name of ["../../.env", "../../.env.local"]) {
  const file = new URL(name, import.meta.url);
  if (existsSync(file)) process.loadEnvFile(file);
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  strict: true,
  verbose: true,
});
