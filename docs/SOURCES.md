# Sources

Survey date: 21 December 2026. Each check was a public GET with a polite User-Agent, after reading robots.txt. No partner database and no private API was accessed. ARVO paths under `/api/` were not requested, because robots.txt disallows them.

Verdicts: **use** (facts may be stored and shown), **link-only** (name, time, place and a link, no copied images or full descriptions), **excluded**.

## ARVO staging (arvo-staging.fly.dev)

Bergur owns ARVO and has granted permission to build and test against staging only. Production hosts `arvo.is` and `arvo.events` are not called.

Checked 21 December 2026 on staging:

| Endpoint | Result |
|---|---|
| `GET /api/status` | 200 `{ ready, hasDb, hasSession, hasSuperadmin, gitSha }` |
| `POST /mcp` | Stateless JSON-RPC. No API key was required. |
| `GET /mcp` | 405. POST only. |
| `GET /api/tix/vendor-slug/:slug/events` | Public ticket feed for one vendor. `white-lotus` returned `[]`. |

MCP tools on staging:

| Tool | What it does |
|---|---|
| `list_categories` | Category, event type and region keys |
| `search_vendors` | Up to 20 public vendors, with `priceFrom` only when ARVO states one |
| `get_vendor` | Public profile, packages, rooms, profile URL |
| `check_availability` | free / taken / unknown for a date |
| `hold_table` | Holds a restaurant table for 15 minutes. Not a booking. |
| `request_booking` | Asks ARVO to email the guest a confirmation link. Nothing is booked until the guest confirms. |

The midar adapter reads `ARVO_API_BASE` and optional `ARVO_API_KEY`. It refuses every host except `arvo-staging.fly.dev`. It does not call `hold_table` or `request_booking` unless `ARVO_ALLOW_HOLDS=1`. Staging vendors are not published on the miðar site.

### What ARVO still needs to add

Requirement: a public ticket search across vendors, not only one vendor slug.
Lokið þegar: `POST /mcp` on staging lists a read-only tool that returns upcoming public events with name, start, place, price when stated, and the ticket URL.

Requirement: lodging search and availability.
Lokið þegar: staging MCP can search stays for a date range and return a stated price or a null price, never a guessed price.

Requirement: venue inquiry without a visitor account on miðar.
Lokið þegar: a staging tool accepts a venue inquiry and returns a reference, and the guest confirms by email or SMS code.

Requirement: room availability for meeting rooms.
Lokið þegar: `get_vendor` or a new tool returns each room's capacity and whether a stated date is free, taken or unknown.

## ARVO production (arvo.is)

ARVO is the intended first booking backend. It is not shown in the interface.

| Check | Result |
|---|---|
| Public site | Marketplace for venues, catering, music and related services. About 614 suppliers stated on the home page. Ticket pages exist at `/e/{slug}`. |
| `robots.txt` | `Allow: /`. `Disallow: /api/`. `Disallow: /dashboard/`. Sitemap listed. |
| `llms.txt` and `llms-full.txt` | Published. They describe the marketplace, ticket pages and the sitemap. They do not document an API or MCP server. |
| `openapi.json`, `swagger.json` | 404 |
| `/.well-known/mcp.json`, `/.well-known/mcp`, `/.well-known/api-catalog`, `/.well-known/agent.json`, `/.well-known/ai-plugin.json` | 404 |
| `/developers`, `/docs`, `/agents.md` | 404 |
| `/mcp` | 404 JSON `{ "message": "Not found" }`. Response headers mention MCP CORS headers, but no server is published at that path. |
| User terms (`/legal/terms`, updated 15 August 2026) | Users may not "safna gögnum úr ARVO með sjálfvirkum hætti í stórum stíl án heimildar" (collect data from ARVO automatically at large scale without permission). |
| Sitemap | Public category pages, vendor profiles, and a handful of ticket events (`/e/heilog-skata-skotuhladbord-hola-mathus`, `/e/ciao-hola-antipasti-tiramisu`, `/e/uppistand-aumingja-eg-gisli-einarsson-frumsyning`, `/e/thorrablot-vikings`, `/e/egilsson-saga-thorsteins-hvita-egilssonar-skalla-grimssonar`). |
| Public ticket HTML | `/e/uppistand-aumingja-eg-gisli-einarsson-frumsyning` returns schema.org Event JSON-LD: name, start `2027-01-16T20:00:00+00:00`, place Landnámssetur Íslands, offer 7950 ISK, availability SoldOut, url back to the same page. That is a public page, not a booking API. |

### ARVO endpoints that exist today

No public search, availability, hold, ticket, lodging, room or inquiry API is published. No MCP tool list is published. `ARVO_API_KEY` is not used, because there is no documented endpoint to send it to.

What is missing before ARVO can sit behind the site:

- A documented public API or MCP server, with auth, rate limits and the fields returned.
- Permission that covers search, availability, table holds, tickets, lodging, rooms and venue inquiries.
- Confirmation that calling that API is allowed even though `robots.txt` currently disallows `/api/`.
- Bergur adds `ARVO_API_KEY` and the documented base URL in Vercel. Nothing is hardcoded.

Verdict: **excluded from ingest**. Public pages may be linked by a person. The adapter stays empty until a documented public interface is granted.

## Existing miðar sources, rechecked

These already feed the live site. Rechecked 21 December 2026 where noted.

| Source | Public listings | robots.txt | Terms | Verdict |
|---|---|---|---|---|
| tix.is | Front page catalogue, already parsed by the adapter. `midi.is` redirects to tix.is. | `Allow: /` | Purchase terms, silent on reading the public catalogue | **use** (existing adapter) |
| hvirfill.reykjavik.is | Open city API | `/admin` disallowed | Open data | **use** |
| menning.kopavogur.is | WordPress events | standard WP | no reuse ban found in the earlier survey | **use** |
| nordichouse.is | Programme page | allowed | venue's own listings | **use** |
| bioparadis.is | Front page showtimes | `/wp-admin/` only | cinema's own listings | **use** |
| sambio.is | Showtimes pages | account, mypage, websales disallowed | silent on reading showtimes | **use** |
| smarabio.is | Film pages and showtimes | sitemap only | silent | **use** |
| laugarasbio.is | Day fragments | robots.txt 404, treated as allow | silent | **use** |
| graenihatturinn.is | Own programme | empty disallow | venue's own listings | **use** |
| grapevine.is and regional Visit sites | Public calendars | crawl-delay honoured | facts only, already enforced | **use**, facts only |
| hsi.is, ksi.is | Fixtures | allowed | federations' own fixtures | **use** |
| kki.is | No readable fixtures without a granted key | n/a | n/a | **excluded** until `KKI_API_KEY` is granted |
| icelandairwaves.is | Festival schedule | allowed | reference use | **use** while the festival pages exist |

## Sites named in the brief

| Source | What exists | robots.txt | Terms | Verdict |
|---|---|---|---|---|
| dineout.is | Public site and sitemap, including `/search`. Search HTML is a client app shell; no public availability API was found. | `Allow: /` | Terms of use cover booking, gifts and liability. They do not grant republication of the catalogue. | **link-only, not ingested yet**. Do not copy images or descriptions. Do not invent table availability. |
| harpa.is | Public programme site. Ticketed events also appear on tix.is. | `Disallow: /api/` and `/studio/` | not relied on | **link-only**. Do not call `/api/`. Ticketed shows stay covered by Tix. |
| borgarleikhus.is | Public site | `Crawl-delay: 10`. `Disallow: /api/` and `/studio/` | not relied on | **link-only**. Covered by Tix for tickets. |
| leikhusid.is (Þjóðleikhúsið) | WordPress site, sitemap | `/wp-admin/` disallowed | not relied on | **link-only**. Ticketed shows covered by Tix. |
| Bíó Paradís, Sambíóin, Smárabíó, Laugarásbíó | Public showtimes | see table above | cinema's own listings | **use**, already ingested |

## Restaurant sources, checked 21 December 2026

No restaurant catalogue was added. A listing needs a name, a place and a link the source actually published. Hours, prices and table availability stay unpublished unless the source states them.

| Source | What was checked | Verdict |
|---|---|---|
| dineout.is | `robots.txt` allows `/`. `/terms` is a client page, and the earlier survey found no grant to republish the catalogue. | **link-only, not ingested**. Do not copy images or descriptions. |
| tripadvisor.com | `robots.txt` disallows `/api`. The terms page returned 403 to this survey, so reuse permission is unclear. | **excluded**. Unclear terms are left out. |
| ja.is | `robots.txt` allows crawling with `Crawl-delay: 2`, and disallows search paths. `um.ja.is` describes the directory and does not grant republication. | **excluded** until a reuse grant is published. |
| visitreykjavik.is | Sitemap has editorial guides, such as `/foodies-guide-some-best-restaurants-reykjavik`, and no structured restaurant feed. | **excluded** as a catalogue. Guides are their text, not facts to copy. |
| OpenStreetMap | `robots.txt` asks clients not to scrape the site and points to bulk data. The data is under the Open Database License. The recurring refresh reads the Geofabrik Iceland extract, `https://download.geofabrik.de/europe/iceland-latest.osm.pbf`, and filters restaurants with osmium. On 21 December 2026 that extract produced 260 restaurants with a name and their own website. Official Overpass, `https://overpass-api.de/api/interpreter`, returned 502 on three retries the same day and is only a fallback. Unofficial mirrors are not used. | **use**, facts only. The food page lists restaurants that have a name and their own website. Social-only links are left out. Hours appear only when `opening_hours` is tagged. No prices, no copied images. Attribution: © OpenStreetMap contributors, ODbL. Refresh with `packages/ingest/src/osm-restaurants.ts`. The workflow `.github/workflows/osm-restaurants.yml` installs osmium and opens a pull request with the refreshed snapshot. It does not push to `main` and does not merge. |

## Stays and halls, checked 21 December 2026

| Source | What was checked | Verdict |
|---|---|---|
| OpenStreetMap `tourism=hotel` and `tourism=guest_house` | Geofabrik Iceland extract, filtered with osmium. 289 places remain after dropping a repeated name and website. Booking and social links are left out. | **use**, facts only. `/gisting` links to the place's own website. No price and no availability. Attribution: © OpenStreetMap contributors, ODbL. |
| ARVO staging venues | `search_vendors` with category `venue` returned 62 staging venues. Meeting-room category returned 1. | **dev-only**. `/salir` shows them only when `ARVO_CONCIERGE=1`, outside production. A price is shown only when staging states one. No hold and no availability claim. Staging hosts are not linked as public booking pages beyond the staging profile URL returned by the search. |

## Gift cards, checked 21 December 2026

OpenStreetMap restaurant, hotel and guest house tags in the Geofabrik extract contain no gift card page. ARVO staging MCP lists `list_categories`, `search_vendors`, `get_vendor`, `check_availability`, `hold_table` and `request_booking`. A staging venue profile did not include a gift card page.

| Source | What was checked | Verdict |
|---|---|---|
| gefagjof.is | Owner asked for the public catalogue. `https://gefagjof.is/gjafir` lists 40 gift pages. Each page states a name, seller, place and price. Images on those pages are Unsplash photos. `robots.txt` says `Disallow: /`. The terms page says it is a non-binding draft. | **use**, because the owner asked. `/gjafabref` shows name, seller, place and the stated price, and links to the gift page. No copied images or descriptions. No recurring crawl while robots.txt disallows all paths. |

## Rules used for every source

- GET only, one request at a time per host, at least one second apart, or the host crawl-delay.
- Honour robots.txt. A disallowed path is not fetched.
- Never copy images or full descriptions from an aggregator or a seller that has not published them for reuse. Write a short line from the facts and link out.
- Never publish a time, price or availability that the source did not state.
- If the terms forbid reuse, or the answer is unclear, leave the source out.
