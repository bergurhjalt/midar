import { isAllowed, parseRobots, type RobotsRules } from "../robots";
import { DEFAULT_USER_AGENT, RobotsDisallowedError } from "../http";

/**
 * Polite fetcher for the image batch script. At most two requests in flight per host, and at
 * least 500 ms between the start of two requests to the same host (or the host's Crawl-delay,
 * whichever is longer). robots.txt is honoured. Used only from the CLI image pass, never from
 * a Next.js function.
 */

export const IMAGE_MAX_CONCURRENT_PER_HOST = 2;
export const IMAGE_MIN_GAP_MS = 500;

const USER_AGENT = process.env.INGEST_USER_AGENT ?? DEFAULT_USER_AGENT;

type HostState = {
  active: number;
  lastStart: number;
  delayMs: number;
  robots: RobotsRules | null | undefined;
  waiters: Array<() => void>;
};

const hosts = new Map<string, HostState>();

function hostState(host: string): HostState {
  let s = hosts.get(host);
  if (!s) {
    s = { active: 0, lastStart: 0, delayMs: IMAGE_MIN_GAP_MS, robots: undefined, waiters: [] };
    hosts.set(host, s);
  }
  return s;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function acquire(s: HostState): Promise<void> {
  while (s.active >= IMAGE_MAX_CONCURRENT_PER_HOST) {
    await new Promise<void>((resolve) => s.waiters.push(resolve));
  }
  s.active++;
  const wait = s.lastStart + s.delayMs - Date.now();
  if (wait > 0) await sleep(wait);
  s.lastStart = Date.now();
}

function release(s: HostState): void {
  s.active--;
  s.waiters.shift()?.();
}

async function loadRobots(origin: string, s: HostState): Promise<void> {
  if (s.robots !== undefined) return;
  try {
    const res = await fetch(`${origin}/robots.txt`, {
      headers: { "user-agent": USER_AGENT, accept: "text/plain,*/*;q=0.5" },
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
    });
    const text = res.ok ? await res.text() : "";
    if (res.status === 200 && /user-agent/i.test(text)) {
      s.robots = parseRobots(text, USER_AGENT);
      if (s.robots.crawlDelaySeconds) s.delayMs = Math.max(s.delayMs, Math.ceil(s.robots.crawlDelaySeconds * 1000));
    } else {
      s.robots = null;
    }
  } catch {
    s.robots = null;
  }
}

export type ImageFetch = {
  url: string;
  status: number;
  contentType: string;
  buffer: Buffer;
  text: string;
};

/** GET one URL under the per-host throttle and robots.txt. */
export async function fetchImageResource(url: string, accept: string, timeoutMs = 30_000): Promise<ImageFetch> {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error(`Unsupported URL: ${url}`);
  const s = hostState(parsed.host);
  await acquire(s);
  try {
    await loadRobots(parsed.origin, s);
    if (s.robots && !isAllowed(s.robots, parsed.pathname + parsed.search)) throw new RobotsDisallowedError(url);
    const res = await fetch(url, {
      headers: { "user-agent": USER_AGENT, accept },
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const buffer = Buffer.from(await res.arrayBuffer());
    return { url: res.url, status: res.status, contentType: res.headers.get("content-type") ?? "", buffer, text: buffer.toString("utf8") };
  } finally {
    release(s);
  }
}

/** Test helper: clear per-host state between cases. */
export function resetImageThrottle(): void {
  hosts.clear();
}
