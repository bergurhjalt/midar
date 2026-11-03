/** Hosts listed in next.config `images.remotePatterns`. Anything else is served as-is (the admin may enter any URL). */
const OPTIMIZED_HOSTS = new Set(["images.unsplash.com"]);

export function imageProps(url: string): { src: string; unoptimized?: boolean } {
  try {
    return OPTIMIZED_HOSTS.has(new URL(url).hostname) ? { src: url } : { src: url, unoptimized: true };
  } catch {
    return { src: url, unoptimized: true };
  }
}
