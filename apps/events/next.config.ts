import { existsSync } from "node:fs";
import type { NextConfig } from "next";

// One .env at the monorepo root. Variables already set (e.g. on the host or in
// apps/events/.env.local) take precedence; loadEnvFile never overwrites them.
const rootEnv = new URL("../../.env", import.meta.url);
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const nextConfig: NextConfig = {
  transpilePackages: ["@midar/db", "@midar/ingest"],
  // The worker route reads this file at runtime; keep it in traced deployments (Vercel/standalone).
  outputFileTracingIncludes: { "/maplibre-worker.js": ["./node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs"] },
  poweredByHeader: false,
  // next dev would otherwise write apps/events/AGENTS.md on every start.
  agentRules: false,
  images: {
    formats: ["image/avif", "image/webp"],
    // Keep in sync with OPTIMIZED_HOSTS in src/lib/images.ts. Other hosts are served unoptimised.
    remotePatterns: [
      "images.unsplash.com",
      "cdn.tixly.com",
      "tix-prod-cdn.s3.eu-west-1.amazonaws.com",
      "images.ctfassets.net",
      "hvirfill.reykjavik.is",
      "menning.kopavogur.is",
      "nordichouse.is",
    ].map((hostname) => ({ protocol: "https" as const, hostname })),
  },
};

export default nextConfig;
