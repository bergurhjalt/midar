# Sources

Survey date: 21 December 2026. Each check was a public GET with a polite User-Agent, after reading robots.txt. No partner database and no private API was accessed. ARVO paths under `/api/` were not requested, because robots.txt disallows them.

Verdicts: **use** (facts may be stored and shown), **link-only** (name, time, place and a link, no copied images or full descriptions), **excluded**.

## ARVO staging (arvo-staging.fly.dev)

Bergur owns ARVO. Development and preview use staging. Production uses the base URL and key set in Vercel. Tests and CI do not call the production host.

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

The midar adapter reads `ARVO_API_BASE` and `ARVO_API_KEY`. When the base URL is unset outside production, it uses the staging default. Production never falls back to staging, and rejects a base URL that contains `staging` or `fly.dev`. A failed call returns no ARVO data. It never calls `hold_table` or `request_booking`.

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
| ksi.is | Fixtures | allowed | federation's own fixtures | **use** |
| hsi.is | Fixtures (only via `/api/`) | `Disallow: /api/` since 2026-12-22; no allowed page carries fixtures | federation's own fixtures | **disabled**, permission asked (INGEST.md) |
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
| ARVO venues | The adapter reads `ARVO_API_BASE` and `ARVO_API_KEY`. `/salir` shows venues only when `ARVO_CONCIERGE=1` and the adapter is configured. A price is shown only when the source states one. No hold and no availability claim. | **use when configured**. Missing env hides the section. |

## Gift cards, checked 21 December 2026

gefagjof.is is the gift card site. miðar shows six highlights on `/gjafabref` and links to `https://gefagjof.is/gjafir` for the full selection. The highlights use the published name, seller, place and price. Images are not copied. `GEFAGJOF_FEED_URL` can replace those highlights when a JSON feed exists. On 21 December 2026 no JSON feed was published, so the page uses the static highlights. The page revalidates every hour. There is no per-gift page on miðar.

## Venue coordinates for evening walks, checked 21 December 2026

Walking time uses a verified point for each cinema, Harpa, Borgarleikhúsið and Þjóðleikhúsið. The points are OpenStreetMap nodes or ways, listed in `apps/events/src/lib/venue-coords.ts`. A city centroid is not used. Restaurant points come from the OpenStreetMap extract, one point per branch.

## Pictures, checked 21 December 2026

A picture is shown only when the image row records a source and a licence that allows display. The row keeps `source_url`, `origin`, `credit` and `credit_url`.

| Kind | Rule |
|---|---|
| Wikimedia venue photo | Optimized copies live in `apps/events/public/venue-photos`, with author, licence and source URL in `apps/events/src/data/venue-photos.json`. A card uses the venue photo when the event itself has no displayable picture. Commons files are preferred. Harpa, Borgarleikhúsið, Laugarásbíó and Háskólabíó use freely licensed files hosted on Icelandic Wikipedia, because Commons has no copy of those photographs. Smárabíó, Sambíóin and Græni hatturinn have no usable Wikimedia photo, so those cards keep the pattern fallback. Hallgrímskirkja uses File:Hallgrímskirkja.jpeg by Andreas Tille, CC BY-SA 4.0. A 21 December 2026 Commons search found no usable photo of Sambíóin Kringlunni, Smárabíó or Salurinn. Dill is the restaurant with a Commons photo of the room. |
| Unsplash stand-in | Not shown. A stock photo of another cinema is not a picture of the venue. |
| Tix, cinema and organizer feed images | Not shown while the source terms are silent on copying or re-hosting. The card uses the pattern fallback. Facts and the ticket link stay. |
| Re-hosted copies | Not used as a way around a missing display licence. |
| Restaurant share image | On 21 December 2026 Bergur instructed the site to use the share image a restaurant publishes on its own Dineout or Noona page. The stored file keeps the source URL. The credit is Mynd: [staðurinn] / dineout.is or noona.is. The original is resized for display and is not cropped or edited. A removal request goes in docs/restaurant-image-removals.txt. |
| Booking postcode and venue kind | Dineout publishes zipCode and category labels on the restaurant page. Noona publishes the street and town. A missing postcode is filled only from an OpenStreetMap address point with the same street and house number in the Geofabrik Iceland extract, and only when that match is unique. A bakery, cafe or bar label is used when Dineout, a Noona cafe or wine-bar listing, or the matching OpenStreetMap tag states it. |

The footer says pictures appear only when the source and licence are recorded.

## Bars, pubs and cafes for evening plans, checked 24 December 2026

| Source | What was checked | Verdict |
|---|---|---|
| OpenStreetMap `amenity=bar`, `amenity=pub`, `amenity=cafe` | Geofabrik Iceland extract `https://download.geofabrik.de/europe/iceland-latest.osm.pbf`, filtered with osmium by `packages/ingest/src/osm-bars-cafes.ts`. On 24 December 2026 the extract had 64 named bars (19 with hours), 66 named pubs (25 with hours) and 219 named cafes (131 with hours). The snapshot keeps only named places that publish `opening_hours`: 175 places. `robots.txt` on openstreetmap.org asks clients not to scrape the site and points to bulk data. Terms: Open Database License. Attribution: © OpenStreetMap contributors. | **use**, facts only. Hours appear only when tagged. No copied images. |
| Dineout and Noona booking snapshot | Existing `apps/events/src/data/booking-restaurants.json`. Places with `kind: "bar"` or `kind: "kaffihus"` can fill an after step. Hours come from a same-name OpenStreetMap match when one exists. | **use**, existing snapshot. |

Holiday hours are not in OSM. No municipality holiday table was curated for this change, so OSM hours are used as stored. That gap is ÓSTAÐFEST.

## Weather and aurora, checked 24 December 2026

| Source | URL | robots.txt | Terms | Verdict |
|---|---|---|---|---|
| vedur.is forecast XML | `https://xmlweather.vedur.is/?op_w=xml&type=forec&lang=is&view=xml&ids=1&params=F;D;T;W;N;R` | 404 JSON, treated as no disallow. The service asks clients not to fetch too often. | https://eldri.vedur.is/um-vi/vefurinn/notkunarskilmalar/ : free use, including commercial, if the source is credited with where and when it was downloaded. Do not change the data without saying what comes from IMO. | **use**. Server fetch at most once an hour. Credit: Veðurspá: Veðurstofa Íslands / Forecast: Icelandic Met Office, with the fetch clock. |
| vedur.is aurora XML | `https://xmlweather.vedur.is/aurora?op=xml&type=index` | same host, no robots.txt | same terms | **use**. Activity 0 to 9, sunset, darkness, sunrise and moon for Reykjavík. |
| NOAA SWPC Kp | `https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json` | public US government product | public domain | **fallback only**, labelled as NOAA Kp. |
| Visit Reykjavík aurora spots | `https://visitreykjavik.is/top-spots-northern-lights-reykjavik` | editorial page | link only | **link only**. Place names stored. Coordinates from OpenStreetMap, ODbL. |

Station ids that returned a forecast on 24 December 2026: 1 Reykjavík, 3471 Akureyri - Krossanesbraut, 571 Egilsstaðaflugvöllur, 5544 Höfn í Hornafirði, 990 Keflavíkurflugvöllur, 178 Stykkishólmur, 6300 Selfoss. Ids 422 (timeout), 570, 254 and 6016 returned no forecast. Id 1350 returned valid=0. Ísafjörður and Vestmannaeyjar have no verified town station in this check, so those towns show no forecast. Capital-area towns use station 1.

On 24 December 2026 the aurora feed gave sunset 15:33, darkness 16:50, sunrise 11:22 and activity 3 for that night.

## Rules used for every source

- GET only, one request at a time per host, at least one second apart, or the host crawl-delay.
- Honour robots.txt. A disallowed path is not fetched.
- Never copy images or full descriptions from an aggregator or a seller that has not published them for reuse. Write a short line from the facts and link out.
- Never publish a time, price or availability that the source did not state.
- If the terms forbid reuse, or the answer is unclear, leave the source out.
