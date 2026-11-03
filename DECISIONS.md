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
- Known gap, still not addressed: ingest never deletes occurrences that a source stops listing.

## 2026-11-03 — ESLint
A flat config at the root (`eslint.config.mjs`). `typescript-eslint` recommended rules apply everywhere. `eslint-config-next/core-web-vitals` applies only to `apps/events`. Run with `pnpm lint` at the root rather than as a turbo task, because one config covers the whole repo.

## 2026-11-03 — Seed goes through `ingestEvent()`
`pnpm db:seed` generates 60 events deterministically and passes each one through `ingestEvent()`, so the seed exercises the same code path that real sources will use.

It uses two fake sources (`seed-midasala`, `seed-dagskra`). They describe some of the same venues with different external IDs, to exercise venue merging across sources.

Times are anchored to Monday of the current week (UTC), so a re-run within the same week changes nothing. A re-run in a later week adds new occurrences because of the known gap above. The old 6-event `seed` source was deleted from the dev database.
