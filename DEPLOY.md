# Deploy

Vercel environment variables for the `apps/events` project. Set them for **Production**. Vercel exposes them to the build and the runtime. A changed variable only takes effect on the **next deployment**, so redeploy after changing one.

| Variable | Value | Required |
|---|---|---|
| `DATABASE_URL` | Neon pooled connection string for the production branch, ending in `?sslmode=require` | yes |
| `SITE_URL` | Public origin with no trailing slash, e.g. `https://midar.is`. Leave it unset to use the Vercel production domain. Never `http://localhost:3000`: that value is ignored on Vercel, and a production build fails if it would be used. | recommended |
| `ADMIN_USER` | Username for `/admin` basic auth | yes |
| `ADMIN_PASSWORD` | Password for `/admin` basic auth, long and random | yes |
| `CRON_SECRET` | Long random string. Vercel Cron sends it as `Authorization: Bearer …` to `/api/cron/*` | yes |
| `APP_SECRET` | Long random string (`openssl rand -base64 48`). Signs email confirmation and manage links and salts the visitor hash for popularity signals. Changing it invalidates every emailed link. | yes |
| `EMAIL_PROVIDER` | `log`, or leave unset. Every email goes to `email_log` (`/admin/postur`) and nothing is sent. Any other value fails until a real provider is implemented. | no |
| `EMAIL_FROM` | Sender for when a real provider is connected, e.g. `miðar <helgin@midar.is>` | no |
| `HIDE_SEED_EVENTS` | `1`. Moot once `pnpm ingest -- purge-seed` has run. | no |
| `BLOB_STORE_ID` | Set by Vercel when the Blob store (`midar-blob`) is connected to the project. Functions and builds authenticate with the project's OIDC token (`VERCEL_OIDC_TOKEN`, injected by Vercel; keep "Secure backend access with OIDC federation" on under Settings → Security). Nothing to type. Without a store id no picture is stored and every card shows a generated poster. | set by Vercel |
| `BLOB_READ_WRITE_TOKEN` | Only for a store that still issues a classic token; not needed with OIDC. | no |
| `KKI_API_URL`, `KKI_API_KEY`, `KKI_API_KEY_PARAM` | KKÍ fixtures feed, once granted (INGEST.md, "KKÍ: applying for API access"). Unset: the kki cron runs and stores nothing. | no |
| `ARVO_API_BASE` | ARVO base URL. Leave unset in production until the ARVO production release. Unset: ARVO stays off and the static listings remain. Preview and development use the staging default when it is unset. Production rejects a URL that contains `staging` or `fly.dev`. | no until that release |
| `ARVO_API_KEY` | ARVO partner key. Leave unset in production until the ARVO production release. Production stays off until both ARVO variables are set. | no until that release |
| `ARVO_CONCIERGE` | `1` shows ARVO-backed sections on `/salir` and `/spjall`. Unset hides them. Holds and booking requests are never called. | no |
| `GEFAGJOF_FEED_URL` | Optional JSON feed for the six gift highlights. Unset or failing: the static highlights are used. | no |

Remove from Production if present: `SITE_URL=http://localhost:3000` (copied from the dev `.env`), `ALLOW_SEED`, `MIDAR_PRODUCTION_BUILD`.

Vercel sets `VERCEL_ENV`, `VERCEL_URL` and `VERCEL_PROJECT_PRODUCTION_URL` itself. Turbo passes them through (`turbo.json` `globalEnv`).

## Database migrations on the Vercel build

Production and preview share one `DATABASE_URL`. The `vercel-build` script runs `packages/db/scripts/vercel-migrate.mjs` before `next build` when `DATABASE_URL` is set. The migrator uses the drizzle journal, so a migration that already ran is skipped. A Postgres advisory lock keeps two concurrent builds from applying the same migration at once. A failed migration fails the build. The connection string is never printed. The build log lists applied migration names only.

`pnpm check` runs `packages/db/scripts/check-migrations.mjs`. A migration that contains `DROP`, `TRUNCATE`, `RENAME`, `ALTER ... TYPE`, or `DROP DEFAULT` fails unless the file name ends in `_destructive.sql`, which needs a separate owner decision. `0003_source_name.sql` already ran on production and is the only historical exception: renaming it would apply the drop again.

`0011_usage_counters` and `0012_link_check_prev` are additive and idempotent (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`).

Manual `pnpm db:migrate` is still available for a local database.

## Database, once per release with schema changes

Run from a machine whose `DATABASE_URL` is the production branch when a data pass is needed. Schema migrations themselves run on the Vercel build.

`next build` prerenders the home and festival pages from the database, so a build against a schema without `images` fails with `relation "images" does not exist` and the deploy never goes live.

```powershell
pnpm db:migrate                   # 0008_plakat (kinds, images, films, teams, matches, geocode cache) and 0009_image_credit, after 0007_retention
pnpm ingest -- purge-seed --dry-run
pnpm ingest -- purge-seed         # permanently deletes the dev seed
pnpm ingest -- dedupe             # merges the existing cross-language duplicates
pnpm ingest -- cleanup-venues
pnpm ingest -- festivals          # creates Iceland Airwaves 2026 and links its events
pnpm ingest -- importance
pnpm ingest -- fix-data           # round 4: alias venues, kinds, coordinates, dedupe, pictures (Blob), coverage. 20–40 minutes the first time.
```

The image pass downloads every picture once and writes to the production Blob store. Production does this by itself: after the deploy, `/api/cron/images` runs every 30 minutes, tries 20 upcoming events per call, and stops contacting hosts once every candidate has been tried. A read of production on 24.12.2026 found 246 upcoming events without their own picture, so the backfill needs 13 invocations and finishes in about seven hours. Later calls return immediately until the weekly refresh. `pnpm ingest -- images` is the laptop pass for a local database. Do not point it at production.

## Blob from a laptop (OIDC)

A local run that should write to the production store needs the same two variables Vercel has: `BLOB_STORE_ID` and a short-lived `VERCEL_OIDC_TOKEN` (12 hours). The Vercel CLI provides both:

```powershell
pnpm dlx vercel@latest login                                   # once per machine
pnpm dlx vercel@latest link --yes                              # once per clone; writes .vercel/project.json (gitignored)
pnpm dlx vercel@latest env pull .env.local --environment=production
```

`.env.local` (gitignored) then holds the production `DATABASE_URL`, `BLOB_STORE_ID`, `VERCEL_OIDC_TOKEN` and the rest. Every script in the repo reads `.env` first and `.env.local` after it, and shell variables beat both. The Blob SDK refreshes an expired OIDC token itself through the linked project when the CLI is logged in; if that fails, run `env pull` again. Delete `.env.local` when the production pass is done, so day-to-day `pnpm dev` and `pnpm ingest` go back to the local copy. While it exists, `pnpm build` and `pnpm check` on the laptop stop with "Production build would emit http://localhost:3000": the pulled file sets `VERCEL=1` and `VERCEL_ENV=production`, so the build guard treats it as a production build and the dev `SITE_URL` in `.env` fails it. That is the guard working; build after deleting the file, or override for one run with `$env:VERCEL=""; $env:VERCEL_ENV=""; pnpm check`. Simplest: trim `.env.local` to the two lines `BLOB_STORE_ID=` and `VERCEL_OIDC_TOKEN=` and keep the production `DATABASE_URL` in `.env` for the pass; then builds work and nothing else changes.

If a production pass ran **without** these variables, it refuses to store pictures (the store reports `none`: "database is remote and no Blob credentials"). A pass from before that guard existed wrote the files to `apps/events/public/media` on the machine that ran it and `/media/<key>/<w>.webp` URLs into `images`, which production cannot serve. Repair once, from that same machine, with `.env.local` in place:

```powershell
pnpm ingest -- upload-local --dry-run   # counts the rows and checks every file exists; nothing is written
pnpm ingest -- upload-local             # uploads each variant to Blob under the same key and rewrites images.variants
```

The command is idempotent (rows with absolute URLs are skipped) and prints `stillLocal`, which must end at 0. A row whose files are gone is deleted so the next `images` run fetches it again.

### New picture widths (round 34)

Pictures stored before round 34 have 480, 960 and 1600 px files; phones now ask for 320 and 640. `images-widths` makes those from each picture's own largest WebP (no new download) and writes them to Blob under the same key, through the same store as `upload-local` (`BLOB_STORE_ID` + `VERCEL_OIDC_TOKEN` from `.env.local`; no `BLOB_READ_WRITE_TOKEN`). Without those two it refuses to write. It skips rows that still have `/media` URLs (run `upload-local` first) and crests, never upscales, and is idempotent. Safe before or after the deploy: the pages only list widths a row has.

```powershell
pnpm ingest -- images-widths --dry-run   # counts pictures and files; nothing is written
pnpm ingest -- images-widths             # writes the files to Blob and appends them to images.variants
```

Then run each new adapter once instead of waiting for its cron: `icelandairwaves.is`, `hsi.is`, `ksi.is`, `bioparadis.is`, `sambio.is`, `smarabio.is`, `laugarasbio.is`, `graenihatturinn.is`.

## Crons

`apps/events/vercel.json`: one ingest cron per source every six hours (21 sources, kki included), the weekend email on Thursdays at 10:00 UTC (`/api/cron/digest`), follow alerts daily at 09:00 UTC (`/api/cron/alerts`), and the image backfill every 30 minutes (`/api/cron/images`). 24 crons, six-hourly ones, and a 30-minute schedule need Vercel Pro.

## Image backfill on Vercel

Vercel Cron calls `GET /api/cron/images` with `Authorization: Bearer $CRON_SECRET`. The route writes only on production. Preview deployments share the production database, so a preview call returns without fetching.

Each invocation:

1. On the first run, clears old `event:` failure markers once, so events marked tried under the previous rules get one new try.
2. Detaches a venue photo stored on an event. A venue photo is not the event picture.
3. Tries up to 20 upcoming events that still have no own picture and no failure marker. The feed image, then the event page (`og:image`, `twitter:image`, JSON-LD, main image). `robots.txt` is honoured. At most two requests are in flight per host, and requests to the same host are at least 500 ms apart. Logos, placeholders, venue photos and a URL reused across three or more different titles are rejected.
4. Stores a usable picture in Vercel Blob (`BLOB_STORE_ID`, with the OIDC token Vercel injects). A miss writes an `event:<id>` failure marker, so the next run continues with the next events.
5. If time remains, stores up to 10 club crests.

The function limit is 300 seconds. The batch stops starting new downloads after 240 seconds. A batch that runs out of time leaves the rest for the next invocation.

When no upcoming event is left to try, the route records the finish and later calls return without contacting hosts. Seven days after that finish, one refresh clears the failure markers and the same 20-event batches run again for new events and sources that later published a picture.

No laptop step is required. The progress row is `images.source_url = cron:image-backfill`.
