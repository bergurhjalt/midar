# Decisions

A log of structural calls and why they were made. Newest last.

## 2026-11-03 — Gifts app removed
`apps/gifts` was deleted. This repo is only the events site; the gift site is a separate project with its own database. No other config, scripts or docs referenced it.

## 2026-11-03 — Keep the monorepo (do not flatten)
Kept: Turborepo + pnpm workspace with `apps/events`, `packages/db`, `packages/ingest`, `packages/ui`.

Why: `ingest` runs outside the web app (CLI/cron today, scrapers later) and must share the schema and client with it. As a separate package it cannot import Next.js code by accident, and it can be deployed on its own. `db` is the single source of truth for both. The cost is low: one app, three internal packages, and no build step for them (they ship TypeScript source and Next transpiles it via `transpilePackages`).

Open: `packages/ui` has one consumer now that gifts is gone. It stays for the moment, pending the spec audit. If nothing else will consume it, it may be folded into `apps/events`.

## 2026-11-03 — Kept as is: ingest sources/dedup/hash design
- `sources` row is unique on `(source, kind, external_id)`. It points to exactly one of event/venue/organizer, and a CHECK constraint enforces that the target matches `kind`.
- `event_occurrences` is unique on `(event_id, starts_at)`. Ingest upserts on that key.
- A content hash (sha256 of the normalized input) is stored on the event's source row. If the hash is unchanged, ingest only bumps `last_seen_at`.
- Venues and organizers are merged across sources by name slug. Fields that are already filled are not overwritten (`coalesce`).
- Stale occurrences: resolved, see "Ingest runs cancel stale occurrences" below.

## 2026-11-03 — ESLint
A flat config at the root (`eslint.config.mjs`). `typescript-eslint` recommended rules apply everywhere. `eslint-config-next/core-web-vitals` applies only to `apps/events`. Run with `pnpm lint` at the root rather than as a turbo task, because one config covers the whole repo.

## 2026-11-03 — Seed goes through `ingestEvent()`
Superseded by "Seed rewritten for the spec" below.

## 2026-11-03 — packages/ui merged into apps/events
It had a single consumer once gifts was removed. Components now live in `apps/events/src/components/ui` (the small design system the spec asks for). One package fewer to version and transpile.

## 2026-11-03 — Telemetry disabled per repo, not per machine
`turbo telemetry disable` and `next telemetry disable` write to global config outside this folder, so instead every script sets `TURBO_TELEMETRY_DISABLED=1`, `NEXT_TELEMETRY_DISABLED=1` and `DO_NOT_TRACK=1` through `cross-env`. That works the same in PowerShell, cmd and bash. Turbo passes the variables through (`globalPassThroughEnv`).

## 2026-11-03 — `pnpm check` is the commit gate
`pnpm check` runs typecheck, then lint, then build. Every commit is made only after it passes.

## 2026-11-03 — Schema extended, not rebuilt (spec audit)
Kept: every existing table, column and constraint. Added to match the spec:
- `event_occurrences`: `price_min`, `price_max`, `ticket_url`, `sold_out`, `on_sale_at` and `last_seen_at`. Indexes on `(status, starts_at)` and `on_sale_at`. Occurrence prices take precedence. The event-level `price_min`/`price_max`/`is_free` are kept as a summary for cards and the "Ókeypis" filter.
- `sold_out` is now a boolean on the occurrence, as the spec asks. The `sold_out` enum value cannot be dropped cheaply in Postgres, so it stays but is never written. Migration 0002 moved existing values to the boolean.
- `saved_events` (device_id, event_id), unique per pair. The device is an anonymous `midar_device` cookie.
- `events.popularity`: a source-provided signal. "Vinsælt" ranks by `popularity + 10 × saves`.
- `venues.description`, `venues.image_url` and `categories.description`, `image_url`, `sort_order`, for image-led cards and rails.
- `sources.source` was renamed to `source_name` (spec wording). This took three migrations (add, backfill, drop) because drizzle-kit prompts interactively for renames. Uniqueness stays `(source_name, kind, external_id)`: `kind` must stay in the key because one table holds source links for events, venues and organizers.
- The `unaccent` extension is enabled for accent-insensitive search.

## 2026-11-03 — Ingest runs cancel stale occurrences
`startIngestRun(source)` records the DB clock. Each occurrence ingest touches sets `last_seen_at = now()`. Events skipped as unchanged (hash match) get all their non-cancelled occurrences touched. `run.finish()` then sets `status = 'cancelled'` on future occurrences of that source's events whose `last_seen_at` is older than the run start. Rows are never deleted.

`finish()` must only be called after a complete crawl; a partial crawl would cancel what it missed. This was verified with a throwaway source: an occurrence dropped from the feed was cancelled, a past one was left alone, and an unchanged rerun cancelled nothing.

## 2026-11-03 — Category taxonomy is curated reference data
The ten categories (name, description, image, order) live in `packages/db/src/taxonomy.ts`, and `syncTaxonomy()` upserts them. Events still only reference categories by slug through ingest. The seed calls `syncTaxonomy()` first; that is the only DB write in the seed that does not go through `ingestEvent()`, and it writes no events.

## 2026-11-03 — Seed rewritten for the spec
63 hand-written Icelandic events across 17 real venues (Reykjavík, Kópavogur, Hafnarfjörður, Reykjanesbær, Akureyri, Ísafjörður, Egilsstaðir). Performers and organizers are fictional. Every event goes through an ingest run per source (`seed-midasala`, `seed-dagskra`, sharing venues so the cross-source merge is exercised).

Times are relative to today in Iceland, and the seed includes tonight, tomorrow and this weekend. Some occurrences are sold out, some events went on sale in the last 1 to 4 days ("Nýtt í sölu"), and some go on sale in the future. A rerun on the same day changes nothing. On a later day, `finish()` cancels the previous day's no-longer-listed future occurrences, so nothing piles up on the site.

Images are Unsplash photos, checked to resolve and to match their category. The dev database was truncated once before this seed; it held only earlier seed data.

## 2026-11-03 — `drizzle-orm` is a direct dependency of `apps/events`
The app's data layer (`src/server/data/*`) builds its own queries with drizzle operators (`and`, `eq`, `sql`, …), so it imports `drizzle-orm` directly and declares it in `apps/events/package.json`, pinned to the same version as `packages/db`. The alternative, re-exporting the operators through `@midar/db`, would make `db` a leaky wrapper around a library the app uses in full. `@midar/db` stays the only owner of the schema, the client and the taxonomy. The build had been failing because the import existed without the dependency.

## 2026-11-03 — "Nýtt í sölu" is computed in SQL, not in the card
`EventSummary.isNew` comes from the same `max(on_sale_at) between now() - 7 days and now()` expression that the `nytt=1` filter uses, so a card and the filter can never disagree, and the card component stays pure (React's `react-hooks/purity` rule rejected `Date.now()` in render).

## 2026-11-03 — `agentRules: false`
`next dev` otherwise writes `apps/events/AGENTS.md` on every start, which leaves an untracked file in the tree. The Next 16 docs it points at are still available under `node_modules/next/dist/docs/`.

## 2026-11-03 — Admin: HTTP basic auth, no accounts
`/admin` sits behind HTTP basic auth (`ADMIN_USER` / `ADMIN_PASSWORD`) in `apps/events/src/proxy.ts`, and every server action calls `requireAdmin()` again because actions are POSTs that a proxy matcher does not necessarily cover. With both variables unset the admin answers 503 rather than being open. The admin is one trusted editor's tool; accounts, roles and audit logs are out of scope until there is more than one editor.

## 2026-11-03 — Admin edits versus ingest
Events created in the admin have no `sources` row, so no ingest run touches them. Events that came from a source are overwritten on the next run of that source (the admin says so on the edit page). A per-field "locked" mechanism was considered and rejected for now: it adds schema and ingest complexity for a case that has not happened yet. Deleting an event in the admin is a hard delete (occurrences, category links, source rows and saves cascade); if the source still lists it, the next run recreates it.

## 2026-11-03 — API conventions
`/api/v1` is read-only plus the device-scoped saved endpoints. Success is `{ data, meta? }`, errors are `{ error: { code, message, details? } }`. Query parameters are English and strict (unknown ones are a 400) while page URLs use Icelandic names; both map onto the same `EventFilters`. Public reads send `s-maxage=60, stale-while-revalidate=300` so a CDN can absorb traffic; saved endpoints are `no-store`. There is no write API: writes go through the admin or ingest.

## 2026-11-03 — No `loading.tsx` on the site segment
A `loading.tsx` wraps its subtree in Suspense and streams the shell with a 200 before the page runs, so `notFound()` on an unknown event, category or venue slug came back as 200 with `noindex`. Correct 404 statuses matter more for a listings site than a skeleton, so the segment-level `loading.tsx` was removed. The home page is ISR anyway and the other pages are one query each.

## 2026-11-03 — Correlated subqueries are written in SQL
Drizzle renders column references unqualified in a single-table select, so a correlated subquery that mentions another table's `id` becomes ambiguous or silently wrong. Admin list queries therefore spell their subqueries out with explicit aliases (`events ev`, `event_occurrences oc`).

## 2026-11-03 — MapLibre worker is served by a route handler
MapLibre GL 6 builds its worker URL at runtime, so Turbopack never emits the worker chunk and every map failed silently in the browser (`Worker failed to load`, found by Lighthouse's console audit). `app/maplibre-worker.js/route.ts` serves `maplibre-gl/dist/maplibre-gl-worker.mjs` straight from the installed package, immutable-cached and versioned by query string, and `map-view.tsx` calls `setWorkerUrl()` with it. This keeps the worker in lockstep with the library version instead of vendoring a copy into `public/`. `outputFileTracingIncludes` keeps the file in traced deployments.
