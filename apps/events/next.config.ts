import { existsSync } from "node:fs";
import type { NextConfig } from "next";

// One .env at the monorepo root. Variables already set (e.g. on the host or in
// apps/events/.env.local) take precedence; loadEnvFile never overwrites them.
const rootEnv = new URL("../../.env", import.meta.url);
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const nextConfig: NextConfig = {
  transpilePackages: ["@midar/db"],
  poweredByHeader: false,
  // next dev would otherwise write apps/events/AGENTS.md on every start.
  agentRules: false,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
};

export default nextConfig;
