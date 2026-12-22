# miðar API v1

Read-only public JSON plus a small cookie-scoped "saved events" API. Base path: `/api/v1`. All responses are JSON, UTF-8, with Icelandic text in the data.

## Conventions

- Success: `{ "data": ... }`, optionally with `"meta"` for pagination.
- Error: `{ "error": { "code": "...", "message": "...", "details"?: ... } }` with a 4xx status. Validation problems return `400` and `details` is zod's tree of issues.
- Dates are ISO 8601 strings in UTC. Iceland has no DST, so UTC is local time.
- Prices are whole ISK. `priceMin`/`priceMax` null means unknown; `0`/`isFree: true` means free.
- Public read endpoints send `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`. Saved endpoints send `no-store`.
- Unknown query parameters are rejected (`400 invalid_query`).
- Slugs match `^[a-z0-9-]{1,80}$`.

## Events

### `GET /api/v1/events`

New in round 4: `kind` (comma list of `event,film,match,exhibition,programme`; default `event,film,match`), `day` (YYYY-MM-DD), `region`, `price` (`okeypis`, `undir-3000`, `3000-8000`, `yfir-8000`), `age` (`allir`, `18`), `accessible`, `sport`, `competition`. Items carry `kind`, `picture` (stored variants with width, height and dominant colour; never a hotlink), `starts` (that window's start times), `rangeStart`/`rangeEnd`/`recurrence` for exhibitions and programmes, `filmId`, `ageRating`, `dubbed` and `match` (teams with crests, competition, score). `meta.total` is the real count of matching events.

Search upcoming events. One item per event, summarising its occurrences inside the requested time window.

| Parameter | Type | Notes |
|---|---|---|
| `q` | string ≤100 | Accent-insensitive match on title, description, venue name and city |
| `category` | slug | e.g. `tonlist`, `uppistand`, `leikhus`, `ithrottir`, `fjolskyldan`, `syningar`, `namskeid`, `matur-og-drykkur`, `naeturlif`, `hatidir` |
| `venue` | slug | Venue slug |
| `city` | string ≤60 | Accent-insensitive equality |
| `when` | `tonight` `tomorrow` `weekend` `week` `month` | Named window. `tonight` runs until 04:00 |
| `from`, `to` | `YYYY-MM-DD` | Explicit window (inclusive days). Wins over `when` |
| `free` | `1`/`true` | Only free events |
| `kids` | `1`/`true` | Category `fjolskyldan` |
| `newOnSale` | `1`/`true` | Tickets opened in the last 7 days |
| `sort` | `date` (default) `popular` `price` `new` `importance` | `popular` = unique devices over the last 7 days (save 3, ticket click 4, detail view 1); `importance` = editorial weight used by the home rails |
| `page` | 1..100 | Default 1 |
| `limit` | 1..100 | Default 24 |

Response:

```json
{
  "data": [
    {
      "id": "uuid",
      "slug": "djasskvold-a-gauknum-5a1f09",
      "title": "Djasskvöld á Gauknum",
      "imageUrl": "https://…",
      "isFree": true,
      "venueName": "Gaukurinn",
      "venueSlug": "gaukurinn",
      "venueCity": "Reykjavík",
      "lat": 64.1488,
      "lng": -21.9395,
      "nextStart": "2026-11-03T21:00:00.000Z",
      "occurrenceCount": 1,
      "priceMin": 0,
      "priceMax": 0,
      "allSoldOut": false,
      "onSaleAt": null,
      "latestOnSaleAt": null,
      "isNew": false,
      "score": 55
    }
  ],
  "meta": { "page": 1, "limit": 24, "hasMore": true }
}
```

`onSaleAt` is set only when every listed occurrence goes on sale in the future.

### `GET /api/v1/events/{slug}`

One event with its venue, organizer (id, name, slug, url), categories, upcoming non-cancelled occurrences, save count and up to six similar events (same shape as the list items).

```json
{
  "data": {
    "id": "uuid", "slug": "…", "title": "…", "description": "…", "imageUrl": "…", "url": "…",
    "status": "scheduled", "priceMin": 4900, "priceMax": 7900, "isFree": false, "popularity": 52,
    "venue": { "id": "uuid", "name": "Harpa", "slug": "harpa", "address": "Austurbakki 2", "postalCode": "101", "city": "Reykjavík", "lat": 64.1504, "lng": -21.9325, "url": null, "description": "…", "imageUrl": "…" },
    "organizer": { "id": "uuid", "name": "…", "slug": "…", "url": "…" },
    "categories": [{ "slug": "tonlist", "name": "Tónlist" }],
    "occurrences": [
      { "id": "uuid", "startsAt": "…", "endsAt": "…", "status": "scheduled", "priceMin": 4900, "priceMax": 7900,
        "ticketUrl": "https://…", "soldOut": false, "onSaleAt": "…", "venueName": "Harpa", "venueSlug": "harpa" }
    ],
    "saveCount": 0,
    "similar": [ … ]
  }
}
```

Occurrence `priceMin`/`priceMax`/`ticketUrl` fall back to the event-level values. `404 not_found` when the slug is unknown.

## Categories and venues

### `GET /api/v1/categories`

All categories in display order with `upcomingCount`.

### `GET /api/v1/venues`

All venues, busiest first, with `upcomingCount`.

### `GET /api/v1/venues/{slug}`

The venue plus `events`: its upcoming events (list-item shape, up to 100).

## Saved events

Anonymous, per device. The server sets an `httpOnly` cookie `midar_device` (UUID, two years) the first time something is saved. The browser sends it automatically; there are no accounts and no tokens.

### `GET /api/v1/saved/ids`

`{ "data": ["uuid", …] }`. Always 200; a device that never saved anything gets an empty list.

### `GET /api/v1/saved`

Saved events in list-item shape, upcoming first, then past ones.

### `POST /api/v1/saved`

Body `{ "eventId": "uuid" }`. `201 { "data": { "eventId": "…", "saved": true } }`. Idempotent. `404 not_found` for an unknown event, `400 invalid_body` / `invalid_json` otherwise.

### `DELETE /api/v1/saved/{eventId}`

`204` whether or not the event was saved. `400 invalid_id` for a malformed id.

## Cron

### `GET /api/cron/ingest`

Runs every ingest adapter in sequence inside a 280 s budget and answers `{ ok, ranAt, sources: [ { source, status, fetched, created, updated, skipped, failed, cancelled, merged, requests, error, log } ] }`. Requires `Authorization: Bearer $CRON_SECRET` (what Vercel Cron sends; a `?secret=` query is not accepted); `401` otherwise, `503` when `CRON_SECRET` is unset. `?source=tix.is` (repeatable) runs only those adapters. `500` when every adapter failed. Scheduled every six hours by `apps/events/vercel.json`.

## Not in the API

Writes to events, venues and organizers happen through `/admin` (HTTP basic auth) or through `packages/ingest`. There is no write API yet.
