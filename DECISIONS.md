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

## 2026-11-04 — Source survey and the five adapters
See `INGEST.md` for the table. Chosen: tix.is (midi.is now redirects to it; no API, but the front page server-renders the whole catalogue in the React flight payload), Hvirfill (Reykjavík city's open event API, open-data licence), menning.kopavogur.is (WordPress REST with ACF dates), grapevine.is (schema.org JSON-LD per event page; the REST routes need auth) and visitakureyri.is (HTML list, Crawl-delay 5 honoured). Skipped on robots.txt: Garðabær's Payload API host (`Disallow: /`) and whatson.is (403). Venue sites that sell through Tix (Harpa, Borgarleikhúsið, Þjóðleikhúsið, Tjarnarbíó, Iðnó, Hof, Salurinn…) are covered through Tix and their own `/api/` routes are disallowed, so they are not crawled.

## 2026-11-04 — Reading a Next.js flight payload counts as structured data
tix.is has no feed or API, and its category pages are 404; the data lives only in the RSC payload of the front page. `packages/ingest/src/rsc.ts` parses that format (rows, `T` text chunks, `$row:path` references) instead of scraping markup, so it is one request per run and breaks only if Tix changes its data model, not its CSS. The checkout link is used as both event URL and ticket URL because the catalogue page URLs are built client-side and could not be confirmed.

## 2026-11-04 — Hvirfill: `accepted` is ignored, `active` is honoured
Most rows from `/find` have `accepted: false`. The city's own calendar app (`hvirfill_pro/js/dist/main.js` on reykjavik.is) never looks at that flag and shows everything the endpoint returns, so neither do we. Rows are grouped on `parent` into one event with many occurrences; the next 120 days are fetched.

## 2026-11-04 — Polite HTTP client is the only way adapters fetch
`createHttpClient()` is GET-only, serialises requests per host with at least 1 s between them (or the host's Crawl-delay), fetches and obeys robots.txt before the first request to a host, sends `midar-ingest/0.1 (+SITE_URL)` and retries once on 5xx/429/network errors. An adapter cannot bypass it because the context only exposes this client. Robots disallows surface as a failed run with the URL in the error.

## 2026-11-04 — Admin edits lock fields; ingest never overwrites them
Supersedes "Admin edits versus ingest" (2026-11-03). `events.locked_fields` lists the column keys an admin changed in the admin form (computed by diffing the saved values against the row). `ingestEvent()` drops those keys from its update, and `categories` locks the category links. The event page shows the locks with an "Aflétta læsingum" button. Venues were already safe (ingest only fills empty venue fields). Occurrence-level admin edits are not locked; a source that changes a showing wins there.

## 2026-11-04 — New venues from ingest are flagged, not auto-trusted
`VenueMatcher` matches on a normalised name key (stop words, city names and hall suffixes removed), then on coordinates within 150 m with a loose name check, then on name similarity ≥ 0.88 within the same city. Anything else is created with `needs_review = true` and listed in `/admin/yfirferd`, where it is approved or merged into an existing venue (events, occurrences and source rows move; empty fields are filled). The seed's venues are curated and never flagged. First real run flagged ~40 venues, including junk like "Reykjavík" and a street address, which is exactly what the queue is for.

## 2026-11-04 — Duplicate detection: strict auto-merge, loose queue
Same event from two sources: title similarity (Dice on bigrams of a normalised title) ≥ 0.92, same venue (id or venue-name similarity ≥ 0.8) and a start within 15 minutes merges automatically; title ≥ 0.70 (≥ 0.85 when a venue is missing) with a showing within 36 hours is queued in `event_duplicates`. The keeper is the real event over a seed one, the admin-edited over the untouched, else the older; the other's source rows, occurrences, saves and categories move over and it is deleted (its slug stops resolving; no redirect table yet). Dismissed pairs are remembered so they are not re-queued. Rows from the same source are never compared.

## 2026-11-04 — Runs are recorded; stale cancellation only after a complete run
`ingest_runs` holds one row per run with trigger, status, counts and the last 300 log lines. `run.finish()` (cancel future occurrences the source stopped listing) is skipped when the run was partial (deadline, `--limit`), returned zero events, or more than half failed. The first tix.is run ingested all 168 events and then failed in the dedupe step (neon-http cannot bind a JS array as `text[]`); the run row says so, nothing was cancelled, and the query now binds each value.

## 2026-11-04 — Multi-day listings become daily slots, midnight means all day
Exhibitions and festivals arrive as a date range. The occurrence model is point-in-time, so a range becomes one occurrence per day for the next 30 days (regenerated every run, so the window rolls). A start time of exactly 00:00 is treated as "no time given": `formatWhen()` prints the day without a clock time.

## 2026-11-04 — Cron route and "Keyra núna"
`GET /api/cron/ingest` requires `CRON_SECRET` (bearer header, as Vercel Cron sends it, or `?secret=`) and runs every adapter in sequence within a 280 s budget (`maxDuration = 300`); `apps/events/vercel.json` schedules it every six hours. The admin "Keyra núna" button runs one adapter inside the server action with a 230 s budget. Adapters doing many requests (Grapevine) cap their work per run and carry the rest to the next run rather than overrunning.

## 2026-11-04 — Seed events are marked, hidden by an env flag
`events.is_seed` is set by the seed (`IngestEvent.isSeed`) and was backfilled from `source_name like 'seed-%'`. `HIDE_SEED_EVENTS=1` removes them from every public list, the sitemap and event pages (they 404), while the admin still shows them. An env flag rather than an admin toggle because there is no settings table yet and the flip happens once per environment.

## 2026-11-04 — Cron runs the longest-waiting source first
One full pass of all five adapters takes about five minutes (menning.kopavogur.is alone needs ~125 s, Grapevine ~2 min), which is close to the 280 s cron budget. Instead of a fixed order that would starve the last adapter, `runAll()` sorts adapters by the time of their last run, so whatever was skipped goes first next time. Over a day of six-hourly runs every source still gets refreshed. Kópavogur paging was trimmed to six pages (300 newest posts), which covers everything upcoming.

## 2026-11-04 — Content rights: facts only from editorial and aggregator sources
Every adapter declares `contentPolicy`. Organizer and venue sources (tix.is, Hvirfill, menning.kopavogur.is, nordichouse.is) are `full`. grapevine.is (an editorial magazine) and the regional tourism offices (visitakureyri.is and six other Markaðsstofur, which aggregate and curate) are `facts`: the runner drops description and image and strips text and image keys from `raw` before anything is stored. The tourism offices were classed as aggregators even though organizers submit to them, because the office, not the organizer, is who we would be copying from. Events without a description show a one-line summary built at render time from the facts (`lib/summary.ts`), never stored, so it always matches the current data. A facts-only source never writes description or image on an existing event, so merges keep the organizer's text.

## 2026-11-04 — Categories: a fallback chain, then a human
`categorize()` takes what the adapter mapped from source labels; if that is empty, the title; then the kind of venue (library → námskeið, museum or gallery → sýningar, concert venue → tónlist, theatre → leikhús); then the first 400 characters of the description. Venue type comes before description because a long English description mentions everything. What is left goes to `/admin/flokkun`, where one click sets a category and locks it against ingest. Church services, prayer meetings and similar have no category in the taxonomy and are expected to stay there. No AI calls.

## 2026-11-04 — Fallback artwork instead of stock photos
Events and venues without an image get `EventArt`: a gradient in the category's colour pair, a faint diagonal texture and an oversized outline icon, drawn with CSS and an inline SVG icon. It costs no image request (good for LCP), works in both themes and makes a missing photo read as a design choice. Hero-sized art on the event page is the same component.

## 2026-11-04 — Non-venues become "Óþekktur staður" placeholders
A bare town ("Reykjavík"), a venue named the same as its town, or a bare street address ("Lauganesvegur 80, apt 201") is not a venue. Ingest maps them to a placeholder venue (`is_placeholder`) that carries the address or town, one per address. Placeholders never enter the review queue, are hidden from venue lists, the sitemap and venue pages, and cards and the event page show the address instead of the name.

## 2026-11-04 — Review queue only holds real decisions
After every run `cleanupVenues()` goes through flagged venues: placeholders as above, merges into an approved venue that matches (name key, a small English-to-Icelandic alias list for Reykjavík institutions, nearby coordinates with a similar name, similar name in the same town), and auto-approval when no approved venue is even half as similar by name. Only plausible-but-uncertain pairs stay. Every merge records the merged name as a `venue-alias` source row, so the next run maps it straight to the target instead of recreating it.

The first cleanup pass made bad merges and was repaired the same hour. Two causes. Tix sends 0,0 coordinates for venues without a position, so "within 40 m" matched dozens of unrelated venues to "Ægir Hafnarfirði". Downtown buildings sit 10 m apart, so Grófarhús venues matched Hafnarhús. Fixes: coordinates outside Iceland are ignored everywhere, distance never decides without a similar name, and venues approved during a pass are not matched against in the same pass. The repair deleted the 45 bad alias rows, cleared the 0,0 coordinates and the content hashes of every non-seed source row, and re-ran every adapter, which re-resolved each event's venue. One wrong venue URL filled in by a bad merge was reset by hand.

## 2026-11-04 — Merged slugs answer 301
`mergeEvents()` writes the losing slug to `slug_redirects` (and repoints any redirect that already led to it). The proxy holds the whole map in memory, refreshed once a minute, and answers `/vidburdir/<old>` with a 301 without touching the database per request. In the minute before a refresh the page itself calls `permanentRedirect()` (a 308). `GET /api/v1/events/<old>` answers 301 to the new API path.

## 2026-11-04 — Home rails widen instead of emptying
A rail with fewer than four events borrows from a wider window and is retitled to match: "Í kvöld" → "Í kvöld og á morgun" → "Næstu daga"; "Um helgina" → "Í vikunni" → "Á næstunni"; "Nýtt í sölu" (last 7 days) → "Nýlega komið í sölu". Merged windows never repeat an event.

## 2026-11-04 — Fixes found on real data
- Kópavogur paging back to ten pages. Trimming it to six for the cron budget cut off recurring library events published months ahead, and the run cancelled their 22 showings. The "whole page older than two weeks" stop already bounds the crawl.
- An unchanged payload no longer skips an event that has stale-cancelled future showings. Before, a showing cancelled because one run missed it stayed cancelled even after the source listed it again.
- A showing's ticket link no longer falls back to the event URL. For facts-only sources that URL is an article or calendar page, and a "Miðar" button pointing at Grapevine was wrong.
- All-day showings (midnight start) show no clock time in the date list either.

## 2026-11-04 — Launch check
Production build with `HIDE_SEED_EVENTS=1`, Lighthouse mobile (simulated slow 4G, Moto G class): home, listing, a tix.is event and a facts-only event all score 100 for performance, accessibility, best practices and SEO. The only failing audit on the first pass was heading order on the listing, category and saved pages (cards are `h3` directly under the `h1`); each now has a visually hidden `h2`. Images from the ingest hosts are optimised by `next/image` (they were served as-is before), and fallback artwork costs no request.

## 2026-11-04 — Cron per source
One Vercel cron per source instead of one for all: a full pass takes about 15 minutes, far over one function's 300 s, so the shared-budget cron reached each source roughly once a day. Each source now runs every six hours in its own slot, staggered five minutes apart (Kópavogur and Grapevine, the slowest at 2.5–3.5 min, get wider slots); the last three move to the next hour so twelve slots fit without overlap. `?source=` takes a short name (`tix`) as well as the adapter name. The longest-waiting mode stays as the fallback when no source is given. Twelve crons at a six-hour frequency need Vercel Pro: Hobby allows only daily crons.

## 2026-11-04 — Trúarlegt
New category for church services: messur, helgistundir, bænastundir, sunnudagaskóli, kvöldkirkja. It is first in the rule order, so a "fjölskyldumessa" is Trúarlegt before Fyrir börn. Concerts in churches stay Tónlist: their titles hit Tónlist and no service word, and Þorláksmessa (a day, not a mass) is ignored for this rule. As a venue-only fallback a church means Trúarlegt, after Tónlist so Langholtskirkja stays a concert hall. `recategorize` adds Trúarlegt to already-categorised events whose title names a service, without removing a source's categories. No image: the category uses its designed artwork. The ingest runner now upserts the taxonomy on every run, since a production database never gets the dev seed that used to create the categories.

## 2026-11-04 — Why production showed seed data and localhost URLs
The live site rendered `canonical`, `og:url` and `og:image` as `http://localhost:3000` and listed the dev seed. The queries were not at fault: every public query applies the seed filter. Both symptoms match a Vercel environment copied from the dev `.env`, which has `SITE_URL=http://localhost:3000` and no `HIDE_SEED_EVENTS`. Turbo's strict env mode was a second possible gap: the Vercel system variables were not in `globalEnv`. Fixes:
- `resolveSiteUrl()` (`apps/events/src/lib/site-url.ts`): `SITE_URL`, except a localhost value on Vercel is ignored. Then `VERCEL_PROJECT_PRODUCTION_URL` for production, `VERCEL_URL` for previews, and localhost only off Vercel. The ingest User-Agent uses the same rule.
- Build guard: `next.config.ts` throws when a production build (`VERCEL_ENV=production` or `MIDAR_PRODUCTION_BUILD=1`) would use a localhost origin. `scripts/check-build.mjs` then scans the prerendered output for localhost after `next build` and fails a production build. Verified with exactly the broken env (localhost `SITE_URL`, `VERCEL_ENV=production`, production domain set): canonical, og:image and hreflang all come out as `https://midar-taupe.vercel.app`.
- `VERCEL`, `VERCEL_ENV`, `VERCEL_URL` and `VERCEL_PROJECT_PRODUCTION_URL` were added to turbo `globalEnv`, along with the new variables.

## 2026-11-04 — Seed is purged, not hidden
`pnpm ingest -- purge-seed [--dry-run]` permanently deletes seed events. Occurrences, saves, signals, categories and source rows cascade. The fictional seed organizers and the seed's venue and organizer source rows are deleted too, and the Unsplash stand-in photos on real venues (Harpa, Iðnó…) are cleared. Seed venues are real places, so they stay. Events a real source merged with a seed event are not seed (`is_seed` is false) and stay. The seed refuses to run when `NODE_ENV` or `VERCEL_ENV` is production. It also refuses when `DATABASE_URL` is not localhost and the database already holds ingested events, because a laptop pointed at production would otherwise pass the NODE_ENV check. `ALLOW_SEED=1` overrides only that second check. `HIDE_SEED_EVENTS` still works, but it is moot once the seed is purged.

## 2026-11-04 — Development and production shared one database
The root `.env` pointed at the same Neon database the live site and its crons use, so every `pnpm db:seed`, `pnpm ingest` and migration on a laptop hit production. `getDb()` now uses node-postgres for a localhost `DATABASE_URL` and Neon HTTP otherwise, so a local Postgres copy can serve as the dev database. Both drivers return `{ rows }` from `execute()`, which is all the code relies on. This session's work was verified against such a copy: `pg_dump` of production, restored into a throwaway local cluster. `pg` is a dependency of all three packages so that pnpm resolves a single drizzle-orm peer set. Recommended: give development its own Neon branch or a local Postgres, and keep the production URL only in Vercel.

## 2026-11-04 — Dedupe: same place and time, even across languages
Two strong signals now merge without title similarity, at a real (non-placeholder) venue:
- **contains**: one normalised title is the whole-word start of the other ("ANOK" and "ANOK – Iceland Airwaves PARTNER EVENT @ Hallgrímskirkja"), with a start within 5 minutes. This applies even within one source, which caught Grapevine and Tix each listing an event twice.
- **translation**: one title Icelandic and one English, from two different sources in one source family (`Adapter.family`; Hvirfill and Grapevine are `reykjavik-listings`). At least 2 shared showings covering half the shorter list, or both are one-offs at the same minute. Unambiguous both ways. And the Icelandic title must account for at least a third of the English title's words, either as the same words or through a small Icelandic→English event glossary (`packages/ingest/src/glossary.ts`).

The word check was not in the brief ("same venue + same start time + same source family is a strong signal even when titles differ"). The first version without it produced false merges when tested on a copy of production. Libraries and galleries run several programmes in the same hour, and Grapevine expands date ranges into daily 16:00 slots, so "Soft Networks" was merged into "Opinn tími á Verkstæðinu" and "Makerspace Open Walk-In Hour" into "Mjúkt net". With the word check, all 19 merges on the production copy were correct, including TEIKNAÐ AF KONUM / DRAWN BY WOMEN, Mjúkt net / Soft Networks and ANOK. Ambiguous pairs, cross-family pairs and wordless one-offs go to `/admin/yfirferd` instead. The keeper is the Icelandic listing (after seed and admin-lock preference). Its title stays, and the English title is stored in `events.title_en`.

`ingestEvent()` keeps it that way. An English title arriving for an event with an Icelandic title goes to `title_en`. Between titles in the same language, only the event's first source writes the title, so a merged event's title no longer flips between sources from run to run. `title_en` is admin-editable and lockable.

`venueKey()` now also drops genitive town names ("Ráðhús Reykjavíkur") and the article on -hús names ("Ráðhúsið"). Without that, Tix's and Airwaves' town hall were two venues and Shygirl was listed twice.

## 2026-11-04 — "Vinsælt" from real signals
`event_signals` holds one row per event, kind, visitor and day. Kinds are `view` (the event page, sent by a beacon once the tab is visible) and `ticket_click` (outbound ticket links). The visitor is an HMAC (keyed with `APP_SECRET`) of the date plus the existing `midar_device` cookie if the visitor has one, otherwise the IP and user agent. Nothing raw is stored, and a new day gives a new hash, so rows can't be joined into a history. No new cookie, no local storage. Bots and prefetches are ignored, and rows older than 30 days are pruned by the ingest cron. The score is 3 × saves + 4 × ticket clicks + 1 × views over the last 7 days, with saves read from `saved_events.created_at`. Source popularity and seed values no longer count. Until 4 events have a score, the home rail shows the top upcoming events by importance and is titled "Stórviðburðir framundan" rather than claiming popularity.

## 2026-11-04 — Importance score for date rails
`events.importance` is recomputed by one UPDATE after every ingest run (`packages/ingest/src/importance.ts`, `pnpm ingest -- importance`). The base is ticketed +40, free one-off (≤ 3 showings in 60 days) +20, recurring 0. Boosts: major venue +15 (a word-boundary list: Harpa, Eldborg, Þjóðleikhús, Hof, Salurinn…), headline source +10 (tix.is, Airwaves), festival programme +10, photo +5, description +3, source popularity rank up to +10. Demotions: long-running exhibition −25, a library session with ≥ 3 showings −30, free recurring programme with ≥ 8 showings −10. The home date rails sort by importance within their window (`rodun=mikilvaegt`, "Mælt með", also in the API as `sort=importance`). Search, category pages and the default listing order are unchanged, so demoted events are still findable. Stored rather than computed per query because the inputs change only when ingest runs.

## 2026-11-04 — Val ritstjórnar
`events.pinned_at`, toggled from the admin event page. Pinned upcoming events are the first rail on the home page and the "picks" in the weekend email, most recently pinned first. A timestamp rather than a boolean, so the newest pin leads.

## 2026-11-04 — English at /en, no cookie
Pages moved from `app/(site)` to `app/[lang]`. The proxy rewrites unprefixed (Icelandic) paths to `/is/...` internally, and `/en/...` is served as is. Pages stay statically cached per language, URLs are shareable, and there is no language cookie. Page slugs are Icelandic in both languages. Strings are in `lib/i18n.ts`, plus small per-page dictionaries. Links go through a context-aware `Link` that adds `/en`. Every page has a canonical URL and hreflang alternates, and the sitemap lists both languages. English pages show `title_en` where one exists and wrap content in `lang="en"`, while Icelandic descriptions keep `lang="is"`. The root `<html lang>` stays `is`, because the root layout is shared with the admin and must stay static.

## 2026-11-04 — Email: log provider only
`EmailProvider` (`server/email/provider.ts`) has one implementation, `log`. It renders every message in full (React Email), writes it to `email_log` and the server log, and sends nothing. `EMAIL_PROVIDER` set to anything else throws instead of silently dropping mail. `/admin/postur` shows the outbox, renders each email in a sandboxed frame, and can run the digest or the alerts by hand. Links are HMAC-signed tokens (`APP_SECRET`), not stored. Confirm links expire after 7 days, while the manage link (in every email footer) does not. Confirming takes a button press on `/askrift/stadfesta` (a POST), because mail scanners open GET links. Signup forms give the same answer whether or not an address is already subscribed, send at most 4 emails per address per hour, and have a honeypot. A digest region is applied only on confirmation, so a stranger cannot change someone's region.
- "Helgin": `/api/cron/digest` on Thursdays at 10:00 UTC. It takes the weekend's top events by importance for the subscriber's region (capital area, Akureyri and the north, all of Iceland), plus pinned picks. The dedupe key is the weekend plus the contact, so a rerun sends nothing twice.
- Follow: venue, category or organizer, from their pages and the event page. `/api/cron/alerts` runs daily at 09:00 UTC. It reports events whose sale opened (`on_sale_at`, or first seen if already on sale) after the follow's `notified_until`, in one email per address, and then moves `notified_until` forward.

## 2026-11-04 — Festivals
`festivals` and `festival_events` (with `off_venue`). Events are linked by `IngestEvent.festival` (the Airwaves adapter sets it), by a per-festival regex over title and description for showings from the day before to the day after the festival (re-run after every ingest run and on "Tengja sjálfkrafa"), or by hand in `/admin/hatidir`. The public page shows the schedule by day and then venue, off-venue marked. A listing with the festival's own name is shown as the pass button instead of a three-day row. Iceland Airwaves 2026 (5–7 November) is defined in `packages/ingest/src/festivals.ts` and created by `pnpm ingest -- festivals`. On the production copy it linked 159 events, 14 of them off-venue.

## 2026-11-04 — "Við förum" plans
`plans` and `plan_events`: 1 to 5 events, picked from the saved page, under an 8-character code from an alphabet without look-alike characters. `/vid-forum/<code>` is noindex, has its own OG image listing the events, and offers one `.ics` with all of them. No owner and no editing: a new pick is a new link.

## 2026-11-04 — Calendar feeds
`/dagatal/{stadur,flokkur,hatid,plan,vidburdur}/<slug>.ics`, served by one route handler (`lib/ical.ts`). Feeds hold the next 180 days and at most 600 showings, are CDN-cached for an hour, and keep cancelled showings with `STATUS:CANCELLED` so subscribed calendars update. Midnight starts are all-day events. The festival feed is limited to the festival's dates. Pages link to `webcal://` and to Google Calendar's "add by URL".

## 2026-11-04 — Organizer submissions
`/senda-inn` takes event details, one image and a ticket link. No account. Limits are 5 per submitter-hash per day and 60 per hour in total, plus a honeypot. Images are checked by magic bytes (JPEG, PNG or WebP, ≤ 3 MB) and stored in Postgres (`uploads`), served immutable from `/api/v1/uploads/<id>`. That needs no storage service, and the volume is small. Moving to blob storage would only touch `storeUpload` and `getUpload`. `/admin/innsent` approves or rejects. Approval goes through `ingestEvent()` with source `submitted`, so an unknown venue enters the venue review queue like any other.

## 2026-11-04 — Satori ignores `inset`
The event OG image had `inset: 0` on its overlay and text layers. Satori ignores that property and wants `backgroundImage` for gradients, so in production the darkening overlay was missing and the title sat at the top of the photo. Fixed with explicit top, left, width and height.

## 2026-11-04 — New sources (survey in INGEST.md)
- **Cinemas: one event per film, 14 days.** A cinema shows each film many times a day, so the cinema adapters (Bíó Paradís, Sambíóin, Smárabíó, Laugarásbíó) group showtimes per film (per cinema for Sambíóin) into one event with many occurrences, 14 days ahead. Each showing keeps its own booking link. Synopses come from film pages fetched once and reused from the previous run's raw payload. New category Bíó (`kvikmyndir`).
- **Federation fixtures are organizer data.** HSÍ and KSÍ publish their own fixtures (policy `full`). HSÍ is read from the unauthenticated JSON route its own page uses. KSÍ's old web service still times out, so the server-rendered list on the new site is used. KKÍ is skipped: its fixtures come only from a vendor API with an embedded key.
- **Eventbrite and Meetup skipped.** Both APIs need OAuth tokens. Eventbrite's terms forbid scraping. Meetup's terms page returns 403 to our User-Agent, so its scraping clause could not be read first-hand, and its robots.txt disallows its API. No accounts were created.
- **Iceland Airwaves sets are events**, each linked to `iceland-airwaves-2026`. Robots allows everything, and the Content-Signal header (`search=yes, ai-train=no, use=reference`) is read as allowing a listing that links back.
- Græni hatturinn (Akureyri, own ticketing) added. Gamla bíó, Bæjarbíó, Iðnó and Háskólabíó sell through Tix and are covered there.

## 2026-11-05 — „Plakat“: the visual identity is rebuilt, not restyled
The site looked like tonlistarfolk.is (dark cards, Bricolage Grotesque, generic 4:3 thumbnails). `DESIGN.md` now defines the identity and every page was rebuilt against it: warm paper (`--paper #f4efe6`) first with a true charcoal dark mode, Archivo on its width axis as the plakat display face, Instrument Sans for text and Instrument Serif italic for dates and accents, a twelve-ink category colour system used on bands, bars, rules and generated posters, an SVG grain layer, hard offset shadows instead of soft ones, and rectangles instead of pills. Bricolage, Inter and the Unsplash category photos are gone. The legacy token names (`bg-surface`, `text-muted`, …) are aliased in `globals.css` so the admin and emails render on the new paper without a rewrite.

## 2026-11-05 — Cards are chosen by `events.kind`
A new enum `event_kind` (event, film, match, exhibition, programme) decides the card: poster (3:4, category band), film (2:3, rating box, showtime chips), match (two crests, kick-off or score), exhibition/programme (4:3, „Opið til 14. des.“ or „Vikulega, mið. kl. 17:00“, never a clock time). Cinema and federation adapters set film and match; `classifyEvents()` (packages/ingest/src/classify.ts) derives exhibition (Sýningar and span ≥ 14 days or ≥ 10 showings, or all-day showings on ≥ 7 days) and programme (≥ 5 showings over ≥ 21 days, the same weekday and time on at least 60 %, not ticketed) from the showings after every run, and fills `range_start`, `range_end` and `recurrence`. Admins can lock `kind`. One generic card was the brief's explicit anti-goal.

## 2026-11-05 — „Að gerast“ and „Í gangi“ are separate
Day listings (`listByDay`) and the default search only list `HAPPENING_KINDS` (event, film, match). Exhibitions and programmes live in their own rail („Í gangi núna“ on the home page, „Einnig í gangi“ under a day list, their own rail on category pages), on the Sýningar page where they are the point, and behind `?igangi=1` / `?tegund=`. Before this a 120-showing exhibition and the weekly library drop-ins filled every day. The day list is grouped with sticky day headers, one card per event per day carrying that day's times, sorted by importance.

## 2026-11-05 — Category bar items are pages
The top bar (Allt, Tónlist, Leikhús, Bíó, Íþróttir, Uppistand, Fyrir börn, Sýningar, Næturlíf, Matur og drykkur, Námskeið, Hátíðir) links to `/`, `/tonlist`, `/leikhus`, `/bio`, `/ithrottir`, … Each is its own route (eight share `VerticalPage`, three have bespoke layouts, Hátíðir combines the festival list with the category programme). `/flokkar/<slug>` answers 301 to the new path; `/flokkar` stays as an index. The date strip (Í kvöld, Um helgina, 14 day tiles) and the pill filters (verð, svæði, ókeypis, fyrir börn, aldur, aðgengi, plus a `<dialog>` sheet with a plain GET form) are shared by every listing, and every state is in the URL.

## 2026-11-05 — Pictures are stored, never hotlinked
`images` holds every picture once (source URL is the identity): downloaded, EXIF-rotated, resized to 480/960/1600 WebP with sharp, measured, and its average colour read, then written to Vercel Blob in production (`BLOB_READ_WRITE_TOKEN`) or `apps/events/public/media` in development. Cards render `<img srcset>` from the variants with the dominant colour behind, so nothing shifts or flashes. Order of sources per event: feed image, og:image of the event's own page or ticket page (only hosts that are not editorial aggregators and only for events with a `full` policy source), the venue photo (feed, og:image of the venue's own site, or the lead picture of the venue's Wikipedia article with its Commons licence and author kept in `images.credit` and shown under the hero), crests per team from the federation (a handball or basketball side borrows its football side's KSÍ crest), and otherwise the generated poster with the title typeset. A URL that fails is retried at most three times. `pnpm ingest -- coverage` reports the share per source, category and kind; after every run `enrichImages` spends what is left of the time budget.

## 2026-11-05 — Films, matches and teams are first-class
`films` (one row per film across cinemas, keyed by the normalised title without „(ísl. tal)“, 2D/3D and similar) carries runtime, rating, genres, dubbing and subtitles from the cinema; `/bio` groups showtimes per film per cinema per day and `/bio/<key>` shows every cinema. `teams` and `matches` carry both sides, crests, competition, score and whether the match is a national team game; `/ithrottir` lists fixtures by day and results by competition. The KSÍ adapter now reads club fixtures, youth fixtures, national team fixtures and results (score and crests from the cards); HSÍ keeps its JSON route (no results route exists on hsi.is); a KKÍ adapter is ready behind `KKI_API_URL` / `KKI_API_KEY` (INGEST.md explains the application) and yields nothing without them so no match is ever cancelled.

## 2026-11-05 — Coordinates are validated at ingest and geocoded politely
`upsertVenue` drops any lat/lng outside Iceland's bounding box (63–67.2 N, 25–13 W) before writing. `geocodeVenues()` clears existing rows outside the box (one swapped pair, „22 Bar“), then asks Nominatim for venues with an address or town and no coordinates: one request per second, `countrycodes=is`, a contact User-Agent, every answer cached in `geocode_cache`, at most a few dozen per run, and the result must itself be inside Iceland. Placeholders without an address are never geocoded (a town centre pin would be wrong). `venues.region` is filled from the town for the „svæði“ filter.

## 2026-11-05 — Dedupe: long-running items across languages
„Heimur íslenskrar tónlistar“ was three events: Hvirfill (with the exhibition's own name as the venue), tix.is (Harpa) and Grapevine/Airwaves („The World of Icelandic Music“). Two additions in `dedupe.ts`: a venue whose name equals a part of the other event's title counts as the same venue, and two listings with ≥ 7 showings at the same venue whose date ranges overlap by at least half merge when their titles agree, where titles are split at „ | “, „ / “, „ – “ and „: “ into parts, and parts match by containment, 0.9 Dice or the Icelandic–English glossary. The keeper now prefers the listing with organizer content (text, picture, film or match facts) over a facts-only aggregator entry, and a merge carries kind, film, image, age, range and the matches row. `mergeAliasVenues()` merges approved venues that are aliases of each other (the exhibition-named venue into Harpa). On the production copy the three became one event with four sources.

## 2026-11-05 — The header count is real
`searchEvents` runs a count query beside the page query and returns `total`; `listByDay` counts distinct events. Pages and the API (`meta.total`) show „312 viðburðir“, never „Fleiri en 24“.

## 2026-11-05 — Development runs on a local copy, production is the user's to migrate
Everything in this round was built and verified against a local Postgres restored from a 4 Nov production dump (port 54329). Migrations 0008 (`plakat`) and 0009 (`image_credit`) and the data commands were run there only. The commands for production are in the round report and DEPLOY.md.

## 2026-11-05 — Dedupe: a shared leading name at the same venue and minute
Tix, Airwaves and Grapevine described the same Harpa concert three ways („Daði Freyr og Sinfó – IA26 Special Event“, „Daði Freyr & The Iceland Symphony Orchestra“); the translation rule needed a third of the words to match and stopped at 28 %. New strong signal: two one-off listings from different sources at the same real venue within five minutes whose titles open with the same two words merge. Same-source pairs never do (a festival pass and one of its concerts share a title start and a start time on tix.is; the first version merged them on the local copy and the rule was tightened before any production run), and titles with „passi“, „pass“, „armband“ or „wristband“ are excluded. On the local copy the rule merged five real pairs.

## 2026-11-05 — Venues geocode by name alone
HSÍ halls and KSÍ pitches arrive with a name and nothing else, so the geocoder was asking Nominatim about none of them. Real (non-placeholder) venues now qualify by name: address first, then „name, town“, then „name, Ísland“, each answer required to fall inside Iceland. Placeholders still need an address.

## 2026-11-05 — Blob authenticates with OIDC, not a token
Vercel no longer issues `BLOB_READ_WRITE_TOKEN` for a connected store; it sets `BLOB_STORE_ID` and lets functions and builds authenticate with the project's OIDC token. `@vercel/blob` 2.8.2 (the current release) resolves that itself: `put()` without a token looks for `VERCEL_OIDC_TOKEN` (environment or request context) plus `BLOB_STORE_ID`, then falls back to a classic token. `imageStore()` therefore only decides whether Blob is configured (`blobConfigured()`) and passes no token. A laptop running the production image pass gets the same two variables from `vercel link` and `vercel env pull .env.local --environment=production`; the SDK refreshes an expired token through the linked project. Every script now loads root `.env` and then `.env.local` (both already gitignored), shell variables first.

## 2026-11-05 — HSÍ crests from the site's own logo route
The hsi.is scripts reference `/logo/team/<club id>`, which answers a WebP crest for every club id the match feed carries (unknown ids get 406). The handball adapter now sets that as each side's crest URL, so handball sides stop depending on a football club of the same name for a crest; the KSÍ fallback stays for the few without one.

## 2026-11-05 — No local pictures against a remote database
The first production `fix-data` ran before `.env.local` was pulled, found no Blob credentials and fell back to the development store: 639 pictures (88 MB) landed in `apps/events/public/media` on the laptop and the production `images` rows got `/media/…` URLs that Vercel cannot serve. Two changes. `imageStore()` now returns `none` when `DATABASE_URL` is not local and Blob is not configured (`MEDIA_DIR` forces the folder), so a pass can no longer write URLs the site cannot resolve. `pnpm ingest -- upload-local` repairs rows that already went that way: it uploads each local variant to Blob under the same `<key>/<w>.webp` path and rewrites `images.variants`, skipping rows with absolute URLs and deleting rows whose files are gone so the pipeline fetches them again. Re-downloading everything from the sources would have been simpler to write but slower and discourteous to the sources.

## 2026-12-22: Hydration #418 on the home: no explicit <head>, Suspense boundaries per part
**Ákvörðun:** The root layout no longer renders a `<head>` element. The theme script is an inline `<script>` as the first child of `<body>` (it still runs before anything paints). `<html>` keeps `suppressHydrationWarning` because that script sets `data-theme` on it. The home is three Suspense boundaries (search and filters, hero and mosaic, everything below), and the header and bottom nav have one each. `HeaderSearch` (which returned null from `usePathname()`) is gone: the header search always renders and hides on the home through CSS (`body:has([data-home]) .header-search`), so the server markup decides.
**Ástæða:** About one Lighthouse run in 20 to 30 threw React #418 (`args[]=HTML`) on `/` or `/en`; React then re-rendered the whole page on the client and LCP went from 1.7 s to 6 s (score 72 to 76). A probe in the local React DOM build (the function that throws #418 logged its fiber and the DOM node it was given) caught it twice: React was hydrating `<div lang="is">`, the first element of `<body>`, against `<meta charset="utf-8">`, the first child of `<head>`. React's hydration cursor was still inside `<head>`, the only part of our tree that existed only because the layout rendered `<head>` itself. It shows up only when hydration yields at that point, which is why scripted loads never hit it. With no explicit `<head>`: 0 #418 in 60 Lighthouse runs (the same setup hit it 2 in 40 before). `next/script` `beforeInteractive` was tried first: in the App Router it queues the script for the Next runtime (`self.__next_s`) instead of running it in `<head>`, so dark-mode readers would see the light theme flash. The boundaries are the second line of defence: a mismatch inside one re-renders that part, not the hero. Measured: the content streams inside them and is revealed inline during parsing, so observed paint (about 0.6 s), LCP (1.7 s) and CLS (0) are unchanged.
**Ábyrgðaraðili:** Bergur (eigandi verkefnisins); útfært í PR #32.
**Afturkallanlegt:** Já. Restoring `<head><script …/></head>` in `app/layout.tsx` and removing the `<Suspense>` wrappers is a small revert, with no data or URL changes. Keep the `<head>`-less layout unless React fixes singleton hydration across a yield.
