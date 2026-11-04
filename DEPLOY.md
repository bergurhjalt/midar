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

Remove from Production if present: `SITE_URL=http://localhost:3000` (copied from the dev `.env`), `ALLOW_SEED`, `MIDAR_PRODUCTION_BUILD`.

Vercel sets `VERCEL_ENV`, `VERCEL_URL` and `VERCEL_PROJECT_PRODUCTION_URL` itself. Turbo passes them through (`turbo.json` `globalEnv`).

## Database, once per release with schema changes

Run from a machine whose `DATABASE_URL` is the production branch:

```powershell
pnpm db:migrate                   # 0007_retention: title_en, importance, pinned_at, signals, festivals, email, plans, submissions
pnpm ingest -- purge-seed --dry-run
pnpm ingest -- purge-seed         # permanently deletes the dev seed
pnpm ingest -- dedupe             # merges the existing cross-language duplicates
pnpm ingest -- cleanup-venues
pnpm ingest -- festivals          # creates Iceland Airwaves 2026 and links its events
pnpm ingest -- importance
```

Then run each new adapter once instead of waiting for its cron: `icelandairwaves.is`, `hsi.is`, `ksi.is`, `bioparadis.is`, `sambio.is`, `smarabio.is`, `laugarasbio.is`, `graenihatturinn.is`.

## Crons

`apps/events/vercel.json`: one ingest cron per source every six hours, the weekend email on Thursdays at 10:00 UTC (`/api/cron/digest`) and follow alerts daily at 09:00 UTC (`/api/cron/alerts`). 22 crons, and six-hourly ones, need Vercel Pro.
