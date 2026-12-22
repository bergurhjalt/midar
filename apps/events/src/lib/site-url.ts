/**
 * The public origin, resolved once. No imports, so next.config.ts can use it for the build guard.
 *
 * Order: SITE_URL, unless it points at localhost while running on Vercel (an imported dev .env);
 * then Vercel's production domain for production deployments, the deployment URL for previews,
 * the production domain for anything else on Vercel; localhost only off Vercel.
 */
export function isLocalOrigin(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host === "::1";
  } catch {
    return true;
  }
}

export function resolveSiteUrl(env: Record<string, string | undefined> = process.env): string {
  const strip = (u: string) => u.trim().replace(/\/+$/, "");
  const https = (host: string) => `https://${strip(host).replace(/^https?:\/\//, "")}`;
  const onVercel = Boolean(env.VERCEL || env.VERCEL_ENV);
  const explicit = env.SITE_URL?.trim();
  if (explicit && !(onVercel && isLocalOrigin(explicit))) return strip(explicit);
  if (env.VERCEL_ENV === "production" && env.VERCEL_PROJECT_PRODUCTION_URL) return https(env.VERCEL_PROJECT_PRODUCTION_URL);
  if (env.VERCEL_ENV === "preview" && env.VERCEL_URL) return https(env.VERCEL_URL);
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return https(env.VERCEL_PROJECT_PRODUCTION_URL);
  if (env.VERCEL_URL) return https(env.VERCEL_URL);
  return "http://localhost:3000";
}

/** True for a build whose output is served publicly: a Vercel production build, or MIDAR_PRODUCTION_BUILD=1. */
export function isProductionBuild(env: Record<string, string | undefined> = process.env): boolean {
  return env.VERCEL_ENV === "production" || env.MIDAR_PRODUCTION_BUILD === "1";
}

/**
 * True when this server is the public site: a production build (isProductionBuild), or any server
 * started with NODE_ENV=production that is not a Vercel preview (next start on another host). Code that
 * must never fall back to staging or to a development secret checks this, not VERCEL_ENV alone.
 */
export function isProductionRuntime(env: Record<string, string | undefined> = process.env): boolean {
  return isProductionBuild(env) || (env.NODE_ENV === "production" && env.VERCEL_ENV !== "preview");
}
