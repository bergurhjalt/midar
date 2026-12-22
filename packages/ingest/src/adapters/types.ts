import type { HttpClient } from "../http";
import type { IngestEvent } from "../types";

/** What the runner remembers about an event from the previous run of the same source. */
export type KnownSource = {
  externalId: string;
  url: string | null;
  raw: unknown;
  lastSeenAt: Date;
};

export type AdapterContext = {
  http: HttpClient;
  /** The run's clock. Adapters derive "today" from this, never from Date.now(). */
  now: Date;
  log(message: string): void;
  /** Events this source produced before, by external id. Lets an adapter skip refetching unchanged detail pages. */
  known: Map<string, KnownSource>;
  /** Stop after this many events (CLI testing). */
  limit?: number;
  /** Epoch millis. Adapters doing many requests stop politely before this. */
  deadline: number;
  /**
   * Call when the crawl did not cover the whole source (deadline, cap). The runner then
   * skips cancelling occurrences it did not see, so a partial run never hides live events.
   */
  markPartial(reason: string): void;
};

export type AdapterMethod = "api" | "rsc" | "wp-rest" | "jsonld" | "html";

/**
 * "full": organizer or venue source; descriptions and images are kept.
 * "facts": editorial or aggregator source; only title, dates, venue, price, categories and a link are kept.
 */
export type ContentPolicy = "full" | "facts";

export type Adapter = {
  /** Stored as sources.source_name. A hostname. */
  name: string;
  label: string;
  homepage: string;
  method: AdapterMethod;
  contentPolicy: ContentPolicy;
  /** One line for INGEST.md and the admin: why this policy. */
  policyReason: string;
  /**
   * Sources that republish each other's listings share a family (the Reykjavík city calendar and
   * Grapevine's English listings both carry organizer submissions for the same Reykjavík events).
   * Dedupe treats a same-venue, same-start pair within one family as the same event even when the
   * titles are in different languages. Defaults to `name`.
   */
  family?: string;
  /** One line for the admin dashboard. */
  description: string;
  /** Rough events per run, for the dashboard. */
  expectedEvents: string;
  /**
   * Set (to the reason, in Icelandic, for the admin) when the adapter must not run, e.g. the site's
   * robots.txt now forbids what it reads. The adapter stays registered so its label and policy still
   * apply to the events it stored; no run starts (`runAll` and `pnpm ingest -- all` leave it out,
   * `runSource` refuses it before any request), so nothing is cancelled and its events expire naturally.
   */
  disabled?: string;
  fetch(ctx: AdapterContext): AsyncGenerator<IngestEvent>;
};
