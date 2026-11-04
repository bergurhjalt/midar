# Deploy

Vercel environment variables for the `apps/events` project. Set all of them for **Production**. Vercel exposes them to both the build and the runtime.

| Variable | Value |
|---|---|
| `DATABASE_URL` | Neon pooled connection string for the production branch, ending in `?sslmode=require` |
| `SITE_URL` | Public origin with no trailing slash, e.g. `https://midar.is` |
| `ADMIN_USER` | Username for `/admin` basic auth |
| `ADMIN_PASSWORD` | Password for `/admin` basic auth, long and random |
| `CRON_SECRET` | Long random string; Vercel Cron sends it as `Authorization: Bearer …` to `/api/cron/ingest` |
| `HIDE_SEED_EVENTS` | `1` |
