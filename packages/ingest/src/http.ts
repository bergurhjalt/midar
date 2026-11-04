import { isAllowed, parseRobots, type RobotsRules } from "./robots";

/**
 * Polite HTTP client for adapters: GET only, one request at a time per host, at least
 * `minDelayMs` (or the host's Crawl-delay, whichever is longer) between requests to the same
 * host, robots.txt honoured, a clear User-Agent, timeouts and one retry on transient errors.
 */

/** Contact origin for the User-Agent: SITE_URL unless it is localhost, else the Vercel production domain. */
function contactOrigin(): string {
  const site = process.env.SITE_URL?.trim();
  if (site && !/\/\/(localhost|127\.0\.0\.1)\b/.test(site)) return site.replace(/\/+$/, "");
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return prod ? `https://${prod}` : "https://midar-taupe.vercel.app";
}

export const DEFAULT_USER_AGENT = `midar-ingest/0.1 (+${contactOrigin()}; Icelandic event aggregator)`;

export class HttpError extends Error {
  constructor(
    readonly url: string,
    readonly status: number,
    message = `HTTP ${status} for ${url}`,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export class RobotsDisallowedError extends Error {
  constructor(readonly url: string) {
    super(`robots.txt disallows ${url}`);
    this.name = "RobotsDisallowedError";
  }
}

export type HttpResponse = { status: number; url: string; contentType: string; text: string; headers: Headers };

export type HttpClient = {
  get(url: string, init?: { accept?: string; timeoutMs?: number }): Promise<HttpResponse>;
  getText(url: string, init?: { accept?: string }): Promise<string>;
  getJson<T = unknown>(url: string): Promise<T>;
  /** Requests made so far, robots.txt fetches included. */
  readonly requests: number;
};

export type HttpClientOptions = {
  userAgent?: string;
  /** Minimum gap between two requests to the same host. Default 1000 ms. */
  minDelayMs?: number;
  /** Set false only in tests. */
  respectRobots?: boolean;
  log?: (message: string) => void;
  /** Injected for tests. */
  fetch?: typeof fetch;
};

type HostState = { chain: Promise<void>; lastAt: number; delayMs: number; robots: RobotsRules | null | undefined };

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function createHttpClient(options: HttpClientOptions = {}): HttpClient {
  const userAgent = options.userAgent ?? process.env.INGEST_USER_AGENT ?? DEFAULT_USER_AGENT;
  const minDelayMs = options.minDelayMs ?? 1000;
  const respectRobots = options.respectRobots ?? true;
  const log = options.log ?? (() => {});
  const doFetch = options.fetch ?? fetch;
  const hosts = new Map<string, HostState>();
  let requests = 0;

  function host(url: URL): HostState {
    let s = hosts.get(url.host);
    if (!s) {
      s = { chain: Promise.resolve(), lastAt: 0, delayMs: minDelayMs, robots: undefined };
      hosts.set(url.host, s);
    }
    return s;
  }

  /** Runs `fn` after the host's previous request and the polite gap. */
  function enqueue<T>(s: HostState, fn: () => Promise<T>): Promise<T> {
    const run = s.chain.then(async () => {
      const wait = s.lastAt + s.delayMs - Date.now();
      if (wait > 0) await sleep(wait);
      try {
        return await fn();
      } finally {
        s.lastAt = Date.now();
      }
    });
    s.chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  async function rawGet(url: string, accept: string, timeoutMs: number): Promise<HttpResponse> {
    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt > 0) await sleep(2000);
      requests++;
      try {
        const res = await doFetch(url, {
          method: "GET",
          redirect: "follow",
          headers: { "user-agent": userAgent, accept, "accept-language": "is,en;q=0.8" },
          signal: AbortSignal.timeout(timeoutMs),
        });
        const text = await res.text();
        const out = { status: res.status, url: res.url, contentType: res.headers.get("content-type") ?? "", text, headers: res.headers };
        if (res.status >= 500 || res.status === 429) {
          lastErr = new HttpError(url, res.status);
          continue;
        }
        return out;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
  }

  async function ensureRobots(u: URL, s: HostState): Promise<void> {
    if (!respectRobots || s.robots !== undefined) return;
    const robotsUrl = `${u.protocol}//${u.host}/robots.txt`;
    try {
      const res = await rawGet(robotsUrl, "text/plain,*/*;q=0.5", 15_000);
      if (res.status === 200 && /user-agent/i.test(res.text)) {
        s.robots = parseRobots(res.text, userAgent);
        if (s.robots.crawlDelaySeconds) s.delayMs = Math.max(s.delayMs, Math.ceil(s.robots.crawlDelaySeconds * 1000));
        log(`robots ${u.host}: ${s.robots.disallow.length} disallow rule(s)${s.robots.crawlDelaySeconds ? `, crawl-delay ${s.robots.crawlDelaySeconds}s` : ""}`);
      } else {
        s.robots = null;
      }
    } catch {
      // Unreachable robots.txt: treat as absent (standard practice for 4xx/network errors).
      s.robots = null;
    }
  }

  async function get(url: string, init: { accept?: string; timeoutMs?: number } = {}): Promise<HttpResponse> {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error(`Unsupported URL: ${url}`);
    const s = host(u);
    return enqueue(s, async () => {
      await ensureRobots(u, s);
      if (s.robots && !isAllowed(s.robots, u.pathname + u.search)) throw new RobotsDisallowedError(url);
      const res = await rawGet(url, init.accept ?? "text/html,application/json;q=0.9,*/*;q=0.8", init.timeoutMs ?? 45_000);
      if (res.status >= 400) throw new HttpError(url, res.status);
      return res;
    });
  }

  return {
    get,
    async getText(url, init) {
      return (await get(url, init)).text;
    },
    async getJson<T>(url: string) {
      const res = await get(url, { accept: "application/json,*/*;q=0.5" });
      try {
        return JSON.parse(res.text) as T;
      } catch {
        throw new Error(`Not JSON: ${url} (${res.contentType || "no content-type"})`);
      }
    },
    get requests() {
      return requests;
    },
  };
}
