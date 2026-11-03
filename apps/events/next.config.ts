import { existsSync } from "node:fs";
import type { NextConfig } from "next";

// Ein .env í rót monorepo-sins. Breytur sem þegar eru settar (t.d. á Vercel
// eða í apps/events/.env.local) hafa forgang; loadEnvFile yfirskrifar þær ekki.
const rootEnv = new URL("../../.env", import.meta.url);
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const nextConfig: NextConfig = {
  transpilePackages: ["@midar/db", "@midar/ui"],
};

export default nextConfig;
