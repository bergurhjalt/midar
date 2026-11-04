/** Hosts listed in next.config `images.remotePatterns`. Anything else is served as-is (the admin may enter any URL). */
export const OPTIMIZED_HOSTS = new Set([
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
]);

export function imageProps(url: string): { src: string; unoptimized?: boolean } {
  try {
    return OPTIMIZED_HOSTS.has(new URL(url).hostname) ? { src: url } : { src: url, unoptimized: true };
  } catch {
    return { src: url, unoptimized: true };
  }
}
