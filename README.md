# miðar

Allir viðburðir á Íslandi á einum stað. A Next.js site over a Neon Postgres database, with an ingest package that scrapers feed, an anonymous "save" feature, a JSON API and a small admin. The visual identity („Plakat“: a wall of Icelandic event posters) is defined in [DESIGN.md](DESIGN.md).

Commands below are for **PowerShell** on Windows. They work the same in bash without the `$env:` prefix.

## Layout

```
apps/events        Next.js 16 app (site, /admin, /api/v1)
packages/db        Drizzle schema, Neon client, migrations, category taxonomy
packages/ingest    ingestEvent(), ingest runs, dev seed
DESIGN.md          Fonts, palette, type scale, card variants, motion: the contract every page follows
DECISIONS.md       Why things are the way they are (append-only log)
DEPLOY.md          Vercel environment variables
API.md             Public API reference
```

## Requirements

- Node 22 or newer (`node --version`)
- pnpm 12 (`corepack enable; corepack prepare pnpm@12.16.1 --activate`)
- A Neon project (Postgres 18). The free tier is enough for development.

## First run

```powershell
git clone <repo> midar
Set-Location midar
pnpm install

Copy-Item .env.example .env
notepad .env            # paste the Neon DATABASE_URL, set ADMIN_USER / ADMIN_PASSWORD

pnpm db:migrate         # applies packages/db/drizzle/*.sql
pnpm db:seed            # 63 Icelandic events; refuses production (NODE_ENV) and any non-local DB with real data
pnpm dev                # http://localhost:3000
```

One `.env` at the repo root is read by drizzle-kit, the seed, the ingest CLI and the Next app, then `.env.local` on top of it (what `vercel env pull` writes). Variables already set in the shell win.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon pooled connection string with `sslmode=require` |
| `SITE_URL` | Public origin, used for canonical URLs, sitemap and Open Graph. Default `http://localhost:3000` |
| `ADMIN_USER`, `ADMIN_PASSWORD` | HTTP basic auth for `/admin`. Unset = admin disabled (503) |
| `APP_SECRET` | Signs email links, salts popularity signals. Required in production |
| `EMAIL_PROVIDER` | `log` (default, the only one): emails go to `email_log` / `/admin/postur`, nothing is sent |
| `BLOB_STORE_ID`, `VERCEL_OIDC_TOKEN` | Vercel Blob for stored pictures (OIDC; Vercel sets both, `vercel env pull` fetches them for a production pass). Unset in development: pictures go to `apps/events/public/media` |
| `KKI_API_URL`, `KKI_API_KEY` | KKÍ fixtures feed, once the federation grants access (INGEST.md) |

**Use a development database.** A `DATABASE_URL` on localhost uses node-postgres, so a local Postgres works (e.g. a `pg_dump` copy of production). Pointing `.env` at the production branch means every seed, ingest and migration on your machine writes to the live site.

## Everyday commands

```powershell
pnpm dev                 # dev server with hot reload
pnpm check               # typecheck, lint, build: the commit gate
pnpm typecheck
pnpm lint
pnpm lint:fix
pnpm build
pnpm start               # serve the production build on :3000

pnpm db:generate         # new migration from schema.ts changes
pnpm db:migrate
pnpm db:studio           # Drizzle Studio
pnpm db:seed             # idempotent; rerun any day

pnpm ingest -- all       # pull real events from every source (see INGEST.md)
```

Run the dev server on another port when 3000 is taken:

```powershell
pnpm --filter @midar/events exec next dev --port 3001
```

## What is where

### Site (`apps/events/src/app/[lang]`)

Icelandic at the root, English under `/en` (same paths). The proxy rewrites Icelandic paths to `/is/...` internally; see DECISIONS.md "English at /en".

| Route | Page |
|---|---|
| `/` | Home: date strip, tonight's grid, weekend, cinema, „Í gangi núna“, matches, new on sale, popular, kids, venues (ISR 5 min) |
| `/vidburdir` | The programme grouped by day with sticky day headers; date strip, pill filters and the filter sheet; search, map view (`?syn=kort`) |
| `/tonlist`, `/uppistand`, `/fyrir-born`, `/syningar`, `/naeturlif`, `/matur-og-drykkur`, `/namskeid`, `/truarlegt` | Category pages (the top bar), each with its own programme by day, ongoing rail and venues |
| `/bio`, `/bio/[key]` | Every film showing in Iceland: poster wall with showtimes per cinema per day, cinema and language filters; one film across cinemas |
| `/ithrottir` | Fixtures by day and results, by sport and competition, with crests |
| `/leikhus` | Every production on stage with all its dates, by theatre |
| `/leit` | Search page (mobile tab) |
| `/vidburdir/[slug]` | Event: dates, tickets, venue map, save, share, JSON-LD, similar events |
| `/flokkar`, `/flokkar/[slug]` | Category index; `/flokkar/<slug>` 301s to the category page |
| `/stadir`, `/stadir/[slug]` | Venues with map |
| `/vistad` | Saved events for this device (cookie `midar_device`); pick up to 5 into a "Við förum" plan |
| `/vid-forum/[code]` | A shared plan with its own OG image and one .ics |
| `/hatidir`, `/hatidir/[slug]` | Festivals with the schedule by day and venue |
| `/senda-inn` | Organizer submission form (no account), lands in `/admin/innsent` |
| `/askrift`, `/askrift/stadfesta` | Manage or confirm the weekend email and follows (signed links) |
| `/dagatal/{stadur,flokkur,hatid,plan,vidburdur}/[slug].ics` | iCal feeds for Google or Apple Calendar |

Filter parameters are Icelandic in page URLs (`dagur`, `hvenaer`, `flokkur`, `stadur`, `baer`, `svaedi`, `verd`, `okeypis`, `born`, `aldur`, `adgengi`, `igangi`, `tegund`, `grein`, `mot`, `nytt`, `rodun`, `sida`, `fra`, `til`, `syn`) and English in the API. Both map onto the same `EventFilters` in `src/lib/filters.ts`.

### API (`/api/v1`)

See [API.md](API.md).

### Admin (`/admin`)

Basic auth from `ADMIN_USER` / `ADMIN_PASSWORD`, enforced in `src/proxy.ts` and again inside every server action. Events (create, edit, delete, pin to "Val ritstjórnar", English title), their dates, venues and organizers; festivals (`/admin/hatidir`), organizer submissions (`/admin/innsent`) and the email outbox (`/admin/postur`). Events that came from an ingest source are overwritten by the next ingest run; events created in the admin have no source row and stay as they are.

### Metadata

`sitemap.xml`, `robots.txt`, `manifest.webmanifest`, `icon.svg`, `apple-icon` and Open Graph images (site-wide and per event) are generated from `apps/events/src/app`.

## Ingest

Real events come from twenty-one sources (KKÍ waits for a key), including Iceland Airwaves, HSÍ and KSÍ fixtures, four cinemas and Græni hatturinn, besides tix.is, Reykjavík's Hvirfill API, menning.kopavogur.is, Norræna húsið, grapevine.is and the seven regional Visit sites. Editorial and aggregator sources keep facts only (see INGEST.md, "Content rights"). Each has an adapter in `packages/ingest/src/adapters`. The survey of every source looked at, what each allows and how each adapter reads it is in `INGEST.md`.

```powershell
pnpm ingest -- --list                        # the adapters
pnpm ingest -- tix.is --dry-run --limit 5    # parse only; add --json for whole events
pnpm ingest -- hvirfill.reykjavik.is         # real run against DATABASE_URL
pnpm ingest -- all
pnpm ingest -- dedupe                        # re-run duplicate detection over everything
pnpm ingest -- purge-seed [--dry-run]        # permanently delete the dev seed
pnpm ingest -- importance                    # recompute the importance score used by the home rails
pnpm ingest -- classify                      # event kinds (film, match, exhibition, programme), ages, access
pnpm ingest -- geocode                       # coordinates: validate against Iceland, Nominatim for the rest
pnpm ingest -- images                        # store pictures (feed, og:image, venue, Wikimedia, crests), print coverage
pnpm ingest -- coverage                      # image coverage per source, category and kind
pnpm ingest -- upload-local [--dry-run]      # move locally stored pictures into Blob and rewrite their URLs
pnpm ingest -- fix-data                      # the whole release pass
pnpm ingest -- festivals                     # create Iceland Airwaves 2026 and link its events
```

Every run is recorded in `ingest_runs` and shown at `/admin/innlestur`, where each source also has a "Keyra núna" button. New venues and possible duplicates wait at `/admin/yfirferd`. Fields an admin edits on an event are locked against ingest until unlocked on the event page.

In production `apps/events/vercel.json` calls `GET /api/cron/ingest?source=…` (bearer `CRON_SECRET`) once per source every six hours, staggered across the hour; without `source` the route runs the longest-waiting sources. Set `HIDE_SEED_EVENTS=1` to hide the dev seed once real data is in. Vercel environment variables are listed in [DEPLOY.md](DEPLOY.md).

Adapters only ever GET, one request at a time per host, at least one second apart (or the host's Crawl-delay), with robots.txt honoured and the User-Agent `midar-ingest/0.1`.

## Pictures

Every picture is downloaded once, resized to 320/480/640/960/1600 WebP, measured and stored (`images`), then served from our storage with `<img srcset>` and the dominant colour behind it. Vercel Blob in production (OIDC: `BLOB_STORE_ID` plus Vercel's `VERCEL_OIDC_TOKEN`; see DEPLOY.md), `apps/events/public/media` (gitignored) in development. For an event the sources are the feed image, then the image on the event's own page (og:image, twitter:image, JSON-LD, or the main event image). A venue photo, a logo, or a picture reused by many events of the same source is rejected. The card draws the typographic poster only when the source has no usable image. Downloads run from `pnpm ingest -- images` (at most two requests at a time per host, at least 500 ms apart, robots.txt honoured), not from a Next.js function. `pnpm ingest -- coverage` prints the share per source, category and kind.

## Database

Schema in `packages/db/src/schema.ts`; migrations are generated, never hand-edited, except backfills. `sources` links every ingested event, venue and organizer to `(source_name, kind, external_id)`. `event_occurrences` is unique on `(event_id, starts_at)`.

## Performance check

With the production build running (`pnpm build; pnpm start`):

```powershell
pnpm --package=lighthouse dlx lighthouse http://localhost:3000/ --preset=perf --form-factor=mobile --screenEmulation.mobile --output=html --output-path=.tmp/lighthouse/home.html --chrome-flags="--headless=new"
```

## Conventions

- `pnpm check` must pass before every commit.
- Structural decisions go in `DECISIONS.md`, newest last.
- Telemetry for Turbo and Next is disabled per script with `cross-env`, not per machine.
