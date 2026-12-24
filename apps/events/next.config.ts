import { existsSync } from "node:fs";
import type { NextConfig } from "next";
import { isLocalOrigin, isProductionBuild, resolveSiteUrl } from "./src/lib/site-url";

// One .env at the monorepo root. Variables already set (e.g. on the host or in
// apps/events/.env.local) take precedence; loadEnvFile never overwrites them.
for (const name of ["../../.env", "../../.env.local"]) {
  const file = new URL(name, import.meta.url);
  if (existsSync(file)) process.loadEnvFile(file);
}

// Build guard: a production build must never put localhost into canonical, og:url or og:image.
// resolveSiteUrl() already ignores a localhost SITE_URL on Vercel; this catches anything else
// (MIDAR_PRODUCTION_BUILD=1 off Vercel with no public origin). scripts/check-build.mjs then scans
// the prerendered output after the build.
const siteUrl = resolveSiteUrl();
if (isProductionBuild() && isLocalOrigin(siteUrl)) {
  throw new Error(`Production build would emit ${siteUrl} as the site origin. Set SITE_URL to the public origin.`);
}

/**
 * Security headers on every response. The CSP keeps what the site really loads: its own scripts
 * plus inline ones (the theme script in app/layout.tsx and Next's streamed payloads, which have no
 * nonce without making every page dynamic), images from any https host (source pictures that
 * next/image does not optimise load straight from the source), OpenStreetMap tiles for the map and
 * the map worker from /maplibre-worker.js. Nothing may frame the site. Development adds eval and the
 * websocket that hot reload needs.
 */
const dev = process.env.NODE_ENV !== "production";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https://tile.openstreetmap.org${dev ? " ws: wss:" : ""}`,
  "worker-src 'self' blob:",
  "frame-src 'self'",
  "manifest-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(dev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  // Geolocation stays for "Nálægt mér"; nothing else here is used.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=(), serial=(), bluetooth=(), magnetometer=(), gyroscope=(), accelerometer=(), browsing-topics=()" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  async rewrites() {
    return [{ source: "/hero-image/:path*", destination: "https://drf0ac4rmxopl6ny.public.blob.vercel-storage.com/:path*" }];
  },
  transpilePackages: ["@midar/db", "@midar/ingest"],
  // The worker route reads this file at runtime; keep it in traced deployments (Vercel/standalone).
  outputFileTracingIncludes: { "/maplibre-worker.js": ["./node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs"] },
  poweredByHeader: false,
  // /senda-inn uploads one image of up to 3 MB through a server action; leave room for multipart overhead.
  experimental: { serverActions: { bodySizeLimit: "3.5mb" } },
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
      "icelandairwaves.is",
      "web.iceland.mycloudcinema.com",
      "images.markus.live",
      "cdn.taposapp.com",
      "laugarasbio.is",
      "www.graenihatturinn.is",
    ].map((hostname) => ({ protocol: "https" as const, hostname })),
  },
};

export default nextConfig;
