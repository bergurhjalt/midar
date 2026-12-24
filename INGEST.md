# Ingest: sources, research and the adapter framework

How real events get into miðar. The first half is the source survey (what exists, what it allows, what it carries), the second half documents the framework in `packages/ingest`.

Research date: 3–4 November 2026. Every probe was a read-only GET with the User-Agent `midar-ingest/0.1`, at least one second apart per host, after reading the host's robots.txt. No API keys, no logins, no POSTs.

## 0. Content rights (per source)

Organizer and venue sources publish their descriptions and images so they get spread; we keep them. Editorial sources (a magazine) and aggregators (regional tourism offices) wrote the listing text themselves; from those we keep facts (title, dates, venue, price, categories, a link) and the image the listing itself publishes. For those events the site shows its own one-line summary built from the facts (category · day and time · place · price) and a "Nánari upplýsingar" link. The card shows the listing image when the source published one, otherwise the typographic poster. A venue photo is not used as the event image.

| Source | Kind | Policy | What is stored |
|--------|------|--------|----------------|
| tix.is | Ticketing (organizer-supplied listings) | full | Description, image, everything |
| hvirfill.reykjavik.is | Municipal calendar, open licence | full | Description, image, everything |
| menning.kopavogur.is | Municipal culture houses | full | Excerpt, image, everything |
| nordichouse.is | The venue itself | full | Excerpt, image, everything |
| icelandairwaves.is | The festival itself | full | Artist bio, image, everything |
| hsi.is (disabled since 2026-12-22), ksi.is | The federations' own fixtures | full | Facts (teams, competition, hall, time) and the club crests the federations publish |
| bioparadis.is, sambio.is, smarabio.is, laugarasbio.is | The cinemas themselves | full | Synopsis, poster, every showtime |
| graenihatturinn.is | The venue itself (own ticketing) | full | Description, poster, everything |
| grapevine.is | Editorial magazine | facts | Title, dates, venue, price, categories, link, and the listing image. No description. |
| visitakureyri.is | Regional tourism office (aggregator) | facts | As above |
| northiceland.is, westfjords.is, west.is, south.is, east.is, visitreykjanes.is | Regional tourism offices (aggregators) | facts | As above |

Enforcement is in code, not in each adapter: every adapter declares `contentPolicy`, and the runner passes events from a `facts` source through `applyContentPolicy()` (drops the editorial description and strips text keys from `raw`, keeps the listing image). A facts-only source never writes description on an existing event, and writes an image only when the event still has none, so when a Grapevine listing is merged with the same Tix event, the Tix text and picture stay.

## 1. Source survey

### Ranking: value for effort

| # | Source | Access | robots.txt / terms | Updates | Volume (Nov 2026) | Status |
|---|--------|--------|--------------------|---------|-------------------|--------|
| 1 | **tix.is** (Tixly) — national ticketing; **midi.is now redirects here** | No public API. The Next.js front page server-renders the whole catalogue (event groups, showings, venues with coordinates, prices, sale windows, sold-out status) in the React flight payload. One request. | robots: no disallow rules. Terms (`/is/page/skilmalar`) say nothing about automated reading; they cover ticket purchases. | Continuous (box-office data) | 248 event groups on the front page, 168 with upcoming showings, ~1 050 showings, 102 venues | **Adapter: `tix.is`** |
| 2 | **Hvirfill** — Reykjavík city's event system (`hvirfill.reykjavik.is`), feeds reykjavik.is/borgin-okkar, Vísir and the GJUGG app | **Open REST API**, JSON, documented in the browsable endpoint: `/find?f=&t=&sort=start&limit=1000&offset=`, plus `/categories/`, `/eventtypes/`. Published on gagnagatt.reykjavik.is, licence "Annað (opið)". | robots: only `/admin` disallowed. Open data licence. | Continuous | ~1 030 showings / ~120 events in the next 120 days (museums, libraries, pools, festivals) | **Adapter: `hvirfill.reykjavik.is`** |
| 3 | **menning.kopavogur.is** — Salurinn, Gerðarsafn, Bókasafn Kópavogs, Náttúrufræðistofa | WordPress REST, `event` post type with ACF dates/prices/links, `cultural_house` taxonomy with addresses. Slow server (~12 s per 50 posts), so content is left out and the excerpt used. | robots: standard WP (`/wp-admin/` only). No terms about reuse. | Daily-ish | 3 474 posts all time, ~150 upcoming | **Adapter: `menning.kopavogur.is`** |
| 4 | **grapevine.is/events** — Reykjavík Grapevine's listing (English, nationwide, lots of free gallery, bar and community events no ticket site carries) | WP REST event routes need auth (401). Every event page has a **schema.org Event in JSON-LD** with venue address and geo. List page gives ids; detail pages only fetched for new/changed events (≤60 per run). | robots: `/wp-admin/` only. | Daily | 165–190 events listed | **Adapter: `grapevine.is`** |
| 5 | **visitakureyri.is/is/vidburdadagatal** — Markaðsstofa Norðurlands, the calendar for Akureyri and the north | HTML only, but the list page carries dates, times, place, categories and image for every event; one request per run. | robots: ten disallows (search, `/_w/`, …), **Crawl-delay 5**, honoured. | Daily | 81 events | **Adapter: `visitakureyri.is`** |
| 6 | reykjavik.is/borginokkar, visitreykjavik.is, Borgarbókasafn, Listasafn Reykjavíkur | All front ends for Hvirfill data | — | — | Covered by #2 | Skip (duplicate of Hvirfill) |
| 7 | Harpa, Borgarleikhúsið, Þjóðleikhúsið, Tjarnarbíó, Iðnó, Salurinn, Bæjarbíó, Hof (mak.is), Hljómahöll, Gamla bíó, Háskólabíó | Sell through Tix; their sites embed tix.is. Harpa/Borgarleikhúsið/Tjarnarbíó/visiticeland disallow `/api/` (Sanity). Borgarleikhúsið asks Crawl-delay 10. | robots forbid the API routes | — | Covered by #1 | Skip (duplicate of Tix; API disallowed) |
| 8 | **gardabaer.is/vidburdir** | Payload CMS. The REST API at `gardabaer.payload.is/api/events` works (131 events, with `repetitions`), but **that host's robots.txt is `Disallow: /`**. The public page loads events client-side, so its HTML carries none. | API host forbids crawling | — | 131 | **Skipped: robots** |
| 9 | **nordichouse.is** (Norræna húsið) | The programme page `/dagskra/` lists every upcoming event with day, month, time, hall, categories and price in one request. One WP REST call with `slug=a,b,…` adds excerpts and full-size images. | robots ok | Weekly | 11 upcoming (4 Nov) | **Adapter: `nordichouse.is`** (full: the venue itself) |
| 10 | **hafnarfjordur.is**, **mos.is** (Mosfellsbær) | WordPress with an `avista` calendar API, but it serves refuse-collection and school calendars, not events. Events are HTML only. mos.is robots.txt blocks AI crawlers by name (not ours) and carries Content-Signal headers. | ok / ok with signals | — | small | Later (HTML) |
| 11 | **Visit** regional sites: northiceland.is, westfjords.is, west.is, south.is, east.is, visitreykjanes.is | Same CMS as visitakureyri with a newer list template (`.event__single`: date, category, link, no time or place). Detail pages give "7. nóvember kl. 21:00-00:00", price and sometimes a location; fetched only for new or changed entries (≤25 per run). Without a location the town from the list becomes an "Óþekktur staður" placeholder. | Crawl-delay 5, honoured | Daily | 4–12 each, 42 in all | **Adapters: one per site** (facts only) |
| 12 | **bioparadis.is** | WordPress; the front page's "DAGSKRÁ" tab (`#shows_ALLT`) has every film with dated showtimes and booking links. One request, plus `og:description` of each new film page. | robots: `/wp-admin/` only | Daily | ~70 films listed, ~20–40 inside 14 days | **Adapter: `bioparadis.is`** (round 3) |
| 13 | whatson.is | 403 for our User-Agent | blocks bots | — | — | **Skipped: blocked** |
| 14 | sinfonia.is, thjodminjasafn.is, kex.is, opera.is | Connection reset / timeout / TLS error / dead during the survey | — | — | — | Retry later |
| 14a | KSÍ `www2.ksi.is/vefthjonustur` (old SOAP service) | Still times out (4 Nov 2026, round 3) | — | — | — | Not used; see #17 |
| 14b | haskolabio.is | No answer (connection fails). Háskólabíó's events are sold through tix.is (102 venues in the tix catalogue include it). | — | — | — | Covered by #1 |
| 15 | akureyri.is, kopavogur.is (municipal sites) | Next.js; no public events page found (kopavogur.is links to menning.kopavogur.is) | ok | — | — | Covered by #3 / nothing to take |
| 16 | sena.is | Corporate events and conferences | ok | — | — | Not consumer events |
| 17 | **ksi.is** (football) | New Astro site renders fixtures and results server-side, 20 cards a page: club fixtures `/leikir-felaga/felagslid/?category=Fullorðnir|Yngri flokkar&dateFrom=&dateTo=&page=`, national teams `/leikir-felaga/landslid/`, results `/leikir-og-urslit/{felagslid,landslid}/?month=M&year=Y&toggle=results` (month 0-based; the date parameters are ignored there and the list repeats its first page for unknown page numbers). Each card carries day and time, pitch, competition, both teams with crests (`comet.ksi.is/file?id=…`, or `noImageAvailable.png`) and, for played matches, the score. School tournaments appear under adults and are dropped. | robots: `Allow: /` | Continuous | Nov 2026: 73 winter-league fixtures + 15 national-team fixtures + 14 results; 54 kept after dropping school matches. Sept test: 67 senior matches in 30 days. | **Adapter: `ksi.is`** (round 3; crests, results, youth and national teams in round 4) |
| 18 | **hsi.is** (handball) | Drupal; "Næstu leikir" fills itself from the site's own unauthenticated JSON route `/api/hsi/matches/M/upcoming?months=1` (M = senior). One request. Away European games (hall = a country) skipped. | robots: Drupal default (admin, user, search…). **Since 2026-12-22 `Disallow: /api/`**; every fixture page is filled from `/api/`, so nothing allowed carries fixtures. `/logo/team/<id>` and `/sites/default/files/` (crests) stay allowed. No terms on reuse. | Continuous | ~160 senior matches in 6 weeks (Olís, Grill 66, 2. deild, bikar, EHF) | **Adapter `hsi.is` disabled** (round 36); permission asked, see "HSÍ: asking for permission or a feed" |
| 19 | **kki.is** (basketball) | No fixtures in kki.is HTML. Schedules come from third-party widgets (Baskethotel `widgets.baskethotel.com`, MBT `web1.mbt.lt`) that call vendor APIs with an embedded client key; otherwise PDFs (keppnisdagatal). | kki.is robots 404 (allows) | — | — | **Adapter: `kki.is`**, ready for a key; yields nothing until `KKI_API_URL` and `KKI_API_KEY` are set (see "KKÍ: applying for API access" below) |
| 20 | **sambio.is** (Sambíóin) | MCS/Markus platform. `/showtimes?1636-dt=DD.MM.YYYY&1636-theatreAreaID=` (GET works; the form posts) renders one card per showing server-side. Areas 1002 (Kringlan + Egilshöll) and 1005 (Akureyri). | robots: only `/account/`, `/mypage/`, `/websales/` (linked, never fetched). Terms page says nothing about automated reading. | Daily | ~420 showings / ~45 film×cinema events in 14 days | **Adapter: `sambio.is`** (round 3) |
| 21 | **smarabio.is** (Smárabíó) | Webflow. `/bio` lists every film and the dates of its first showings (nested collection, no times); each film page has every showing as `.show-item` (date, time, screen, internet-ticketing.com booking link) plus Movie JSON-LD. | robots: only a sitemap line | Daily | 77 films listed, 20 with showings in 14 days, ~200 showings | **Adapter: `smarabio.is`** (round 3) |
| 22 | **laugarasbio.is** (Laugarásbíó) | Own PHP site; the day tabs call `/movies/frontpagePreviews/YYYY-MM-DD` (HTML fragment: films, posters, times). | robots.txt is a 404 page (allows) | Daily | ~10 films, ~100 showings in 7 bookable days | **Adapter: `laugarasbio.is`** (round 3) |
| 23 | **graenihatturinn.is** (Græni hatturinn, Akureyri) | Own ticketing (not on tix.is). Front page lists every show (`a.events--item`: id, date, title, price, poster); the event page has the time in `og:title` and the text. | robots: `Disallow:` (empty) | Weekly | 19 shows | **Adapter: `graenihatturinn.is`** (round 3) |
| 24 | **icelandairwaves.is** (Iceland Airwaves 2026, 4–7 Nov) | WordPress/Elementor. `/schedule/` is the official timetable (108 sets, `article.ia-set` with ISO start/end, venue, artist link); `/extra-events/` lists off-venue, partner and conference events per day. Artist bios and photos via `wp/v2/artist?slug=…` (50 per call). The `event` REST type holds 2023 data only. | robots: `Allow: /` for `*`; Cloudflare Content-Signal `search=yes, ai-train=no, use=reference` — listing with a link back is search/reference use, nothing is used for AI. Named AI crawlers blocked (not us). | During the festival | 108 sets + 32 extra events (57 slots) | **Adapter: `icelandairwaves.is`** (round 3), `festival: iceland-airwaves-2026` |
| 25 | www.eventbrite.com (Iceland listings) | Public API needs an OAuth token. robots allows `/d/iceland/` pages but disallows `/api/v3/destination/events/` (what the search page calls). | Terms: "Scraping or Commercial Use of Site Content is Prohibited" (automated extraction banned) | — | — | **Skipped: terms forbid scraping; API needs a key** |
| 26 | www.meetup.com (Iceland groups) | Public GraphQL API needs OAuth. robots disallows `/api/`, `?keywords=`, `?source=`, etc. Terms page returns 403 to our UA; Meetup's terms ban automated collection without permission. | Terms forbid scraping; API needs a key | — | — | **Skipped: terms; API needs a key** |
| 27 | gaukurinn.is | WordPress; no events route or event markup on the front page (programme lives on social media / tix). | robots: `/wp-admin/` only | — | — | Nothing to take |
| 28 | gamlabio.is, lemmy.is, baejarbio.is, kexhostel.is, mengi.net | Gamla bíó, Bæjarbíó and Iðnó sell through tix.is (covered by #1); Mengi's front page is a 4 KB shell with no programme; Lemmy and Kex were only probed (robots and front page answer), not examined in depth. | ok / Content-Signal (gamlabio) | — | — | Covered by #1 / later |
| 29 | borgarbio.is (Akureyri cinema) | No answer (4 and 5 Nov 2026: connection fails) | — | — | — | Retry later |
| 30 | haskolabio.is | No answer (5 Nov 2026: connection fails). Háskólabíó's events sell through tix.is. | — | — | — | Covered by #1 |

What "allows it" meant in practice: robots.txt permits the paths we read, the terms do not forbid automated reading, and we never bypass anything (no API hosts whose robots say no, no auth-only routes, no 403s). Everything we take links back to the source for tickets and details.

### Notes per adapter

**tix.is.** `parseFlight()` in `packages/ingest/src/rsc.ts` reads the React Server Components payload (`self.__next_f.push` chunks), resolves `$row:path` references and walks every row for objects with `boxOfficeData.events`. Per group: name, description (Contentful rich text to plain text), image (`eventImagePath` on the Tixly CDN), venue (Contentful venue entry with coordinates), promoter as organizer, per-showing price range, status (`SoldOut`/`FewTickets`), sale start, checkout link. Event URL and ticket URL are both the checkout link, because the catalogue page URLs are built client-side and could not be confirmed. Category pages (`/is/music` etc.) are 404 and the search page carries a subset, so the front page is the only listing found; groups not in any front-page collection would be missed.

**hvirfill.reykjavik.is.** `/find?f=today&t=today+120d&sort=start&limit=1000`, paged by `offset`. One row per showing; rows are grouped on `parent` into one event with many occurrences. The city's own calendar app ignores the `accepted` flag (most rows are `accepted: false`), so only `active` is honoured. Image paths are relative to the API host. No price field exists; "free" is detected from the text.

**menning.kopavogur.is.** `wp/v2/event?per_page=50&orderby=date&order=desc&_fields=…&_embed=wp:featuredmedia,wp:term`, newest first, stopping when a page is entirely older than two weeks ago. Dates from ACF (`start_date`, `start_time`, `end_date`, `end_time`), price text parsed ("5.400-6.000 kr."), ticket link when the action button points at Tix. The venue is the `cultural_house` term with its first address.

**grapevine.is.** `/events/` list → `article[data-event-id]` with title, date text and location. For each id: if the previous run stored JSON-LD and the list text is unchanged, that JSON-LD is reused; otherwise the event page is fetched (≤60 per run, `INGEST_GRAPEVINE_MAX_DETAIL`). Multi-day listings (exhibitions) become one slot per day for the next 30 days. Midnight start times mean "all day" and the site shows no clock time for them.

**visitakureyri.is.** The list page's `.event` blocks. Icelandic date text ("6. júní - 31. desember", "3. - 7. nóvember", "5. nóvember") gets the year that puts it nearest to today; ranges expand to daily slots for 30 days. `/xs/` images are swapped for `/lg/`.

**icelandairwaves.is.** Each timetable set is its own event (artist at venue, one showing, ISO times from `<time datetime>`, already UTC) with `festival: "iceland-airwaves-2026"`; the description opens with "Iceland Airwaves 2026, <venue>. Armband þarf." followed by the artist bio. Timetable column headings (CITY HALL, KOLAPORT, NASA…) map to real venue names and addresses in the adapter; extra-event place names go through the same map plus a few aliases ("Bío Paradís"). Extra events with the same title and place on several days ("The World of Icelandic Music", record-store off-venues) are one event with several showings; their link points at the organizer page (often icelandmusic.is). Outside the festival the pages may disappear or show the next year's lineup; the adapter then yields nothing and the run is not used for cancellation.

**hsi.is (disabled 2026-12-22).** The production run of 22 Dec failed with "robots.txt forbids …/api/hsi/matches/M/upcoming": hsi.is added `Disallow: /api/`. Checked that day: `/naestu-leikir`, `/tournament/<id>`, `/leikir-felaga` and the front page are allowed but each holds only an empty `<div id="…upcoming-matches">` that the site's scripts fill from `/api/`; the sitemap (≈4,900 URLs) lists news and info pages, no match pages. So no allowed page carries fixtures, and the adapter carries `disabled` (see `Adapter.disabled`): it stays registered for its label and content policy, but no run starts, so nothing is cancelled and the stored matches expire as their dates pass. Its cron slot is removed. The crest route is still allowed (it now answers 301 to `/sites/default/files/styles/thumbnail/public/<date>/<id>.png.webp`, and unknown ids get 302 to a default logo instead of 406); 37 of 38 handball teams already have a stored crest. Re-enable only with HSÍ's written permission or a feed of their own (email below). What the adapter did while it ran: one JSON call; one event per match of kind `match`, titled "Home – Away (Competition)", 105-minute slot, category Íþróttir, organizer = home club, both clubs with their HSÍ club ids and a crest URL from the site's own `/logo/team/<club id>` route (WebP, found in the page's scripts; unknown ids answer 406). No results route was found on hsi.is (`/api/hsi/matches/M/results`, `/played`, `/latest` and `/clubs` all answer 404; the "Nýjustu úrslit" page is rendered by Drupal scripts without a public route), so handball results are not shown. Halls carry no address or town, so new halls land in the venue review queue on the first run and are geocoded by name.

**ksi.is.** Five listings per run: senior club fixtures, senior club results (last 10 days), national-team fixtures and results, youth club fixtures; up to 15 pages of 20 cards each for the next 30 days. Card dates have no year; the year nearest the run's clock is used. Each card yields an event of kind `match` with an `IngestMatch`: both teams with KSÍ team ids and crest URLs, the competition, the score when played, and `national` for landslið. School tournaments (`Grunnskólamót`) and old-boys matches are dropped. Pitches carry no address, so they are geocoded by name and town. Out of season (Nov–Jan) the club lists hold winter indoor leagues only.

**Cinemas (bioparadis.is, sambio.is, smarabio.is, laugarasbio.is).** Every film listing is an event of kind `film` with an `IngestFilm` (original title, running time, age rating and genres from Sambíóin's cards, subtitle language from Bíó Paradís, "ísl. tal" from every title); `upsertFilm` keys them into one `films` row per film across cinemas, so /bio shows one poster with every cinema's times. Category Bíó (`kvikmyndir`, new in round 3) plus Fyrir börn for family films and Tónlist only for concert films and live viewings. One event per film (per cinema for Sambíóin), every showing in the next 14 days as an occurrence with its booking link. Synopses come from film pages fetched once and then reused from `ctx.known` (`adapters/cinema.ts`, ≤40 per run); Smárabíó's film pages are fetched every run because they are the only place with times. Sambíóin uses the film page's running time for end times.

**graenihatturinn.is.** List page, then each event page once (≤30 per run) for the start time (`og:title` "TITLE - DD.MM.YYYY HH:MM") and text; reused while the list entry's date and title are unchanged. Without a time, 21:00 is assumed. The list is a static page the site rewrites as often as every minute (nginx; on 22 Dec `Last-Modified` moved 20:52, 20:59, 21:00 with a different size each time). The run of 22 Dec failed with "listed no shows" even though the markup was unchanged and the same parser reads all 27 shows from the live page, so a read during a rewrite is the likely cause. Since round 36 the parser reads each `<a class="events--item">` by attribute name, in any order, with relative or absolute links and the visible Icelandic date as a fallback for `data-date`. An empty list is read once more after 15 s, and a second empty read fails with the page's size, `<title>` and marker count in the error. `adapters/graenihatturinn.test.ts` runs against a fixture cut from the live markup (`adapters/fixtures/graenihatturinn-list.html`).

### First runs against the dev database (4 Nov 2026)

| Source | Run 1 (new) | Run 2 | Requests | Time | Notes |
|--------|-------------|-------|----------|------|-------|
| tix.is | 168 events | 173 fetched: 10 new, 3 updated, 160 unchanged, 4 showings cancelled, 1 merged | 2 | 36 s (126 s on first insert) | 80 of 248 groups had no upcoming showing. Locked-field test passed: an admin-edited title and description survived a forced re-ingest. |
| hvirfill.reykjavik.is | 119 events (1 031 showings) | 119 unchanged | 3 | 20 s | 24 new venues flagged (Borgarbókasafn branches, Árbæjarsafn, Kjarvalsstaðir…) |
| menning.kopavogur.is | 133 events | 133 unchanged | 10 | 125 s | Slow upstream; 7 of its Salurinn concerts were auto-merged with the same events from tix.is |
| grapevine.is | 60 events (detail cap) | 177 fetched: 57 new, 60 updated, 60 reused, 6 merged | 59–62 | 105–139 s | Multi-day exhibitions re-upsert daily because the 30-day slot window rolls; merges hit tix.is, Hvirfill and visitakureyri |
| visitakureyri.is | 81 events | 81 unchanged | 2 | 14 s | 14 new venues flagged; "Menningarhúsið Hof" merged into the existing "Hof" through the review queue |

After the runs: 667 real events (plus 63 seed), 5 002 upcoming showings, 172 venues of which 154 wait for review, 21 events carry more than one source, 19 duplicate pairs pending, 1 dismissed, 164 real events (25 %) have no category yet (library and museum programmes with neutral titles). The first run of every adapter was recorded as `failed` because the dedupe step could not bind an array parameter on neon-http; every event had already been written and nothing was cancelled. Fixed and re-run.

### Second round (4 Nov 2026)

| Source | Events (upcoming) | Requests per run | Notes |
|--------|-------------------|------------------|-------|
| nordichouse.is | 11 | 3 | 1 merged with Hvirfill's copy of the same talk |
| northiceland.is | 11 | 14 first run, 2 after | Overlaps visitakureyri; 1 merged |
| west.is | 9 | 12 / 2 | |
| visitreykjanes.is | 9 | 11 / 2 | 1 merged with tix.is |
| westfjords.is | 5 | 8 / 2 | |
| south.is | 4 | 6 / 2 | |
| east.is | 4 | 4 / 2 | One listing links to Facebook; kept with an external id from title and date |

State after this round, seed hidden: 711 upcoming real events. 16 have no category (2.3 %), all listed at `/admin/flokkun`. 282 have no description and no image of their own (facts-only listings), and show the generated summary and category artwork. No facts-only event carries text or an image. 168 venues, 15 "Óþekktur staður" placeholders, 14 venues waiting for review. 26 duplicate pairs pending, 5 slug redirects.

## 2. Framework (`packages/ingest`)

```
src/
  adapters/        one file per source; each exports an Adapter { name, label, homepage, method, fetch(ctx) }
  http.ts          polite client: GET only, per-host queue, ≥1 s gap (or Crawl-delay), robots.txt, UA, timeout, one retry
  robots.ts        robots.txt parser (longest match, wildcards, Crawl-delay)
  rsc.ts           React flight payload reader (for Next.js sites that embed their data)
  text.ts          HTML → text, entity decoding, normalisation, Dice similarity, date-range expansion, ISK price parsing
  categories.ts    source labels → the curated taxonomy (keyword rules, several hits allowed, rule order = priority)
  venues.ts        VenueMatcher (key, aliases, nearby + similar name, similar name in the same town); non-venue classifier and placeholders
  venue-cleanup.ts after every run: placeholders, merges, auto-approval; mergeVenueInto() records aliases
  policy.ts        content policy (facts-only stripping) and the category fallback hook
  maintenance.ts   strip-editorial, recategorize
  upsert.ts        ingestEvent(): idempotent upsert through sources (source_name, kind, external_id); honours locked fields
  run.ts           startIngestRun(): per-source run that cancels future occurrences the source stopped listing
  dedupe.ts        cross-source duplicates: auto-merge or queue for review; mergeEvents()
  runner.ts        runSource()/runAll(): ingest_runs row, counts, log, time budget, dedupe, classify, geocode, images
  classify.ts      event kinds (exhibition, programme), range and cadence, age limits and access from text
  films.ts         films across cinemas (filmKey, upsertFilm, posters, ages)
  matches.ts       teams and fixtures (upsertTeam, upsertMatch)
  geocode.ts       Iceland bounding box, Nominatim lookups (cached, 1 req/s), regions
  regions.ts       town → region for the "svæði" filter
  images/          store.ts (Vercel Blob or a local folder), pipeline.ts (download, resize, dominant colour, og:image, Wikimedia, crests, coverage)
  registry.ts      ADAPTERS in cron order
  cli.ts           pnpm ingest -- <source|all> [--limit N] [--dry-run] [--json]
```

### Normalised shape

Adapters yield `IngestEvent` (see `types.ts`): source, externalId, title, description, imageUrl, url, status, price summary, isFree, venue (name, address, postal code, city, lat/lng, url), organizer, categories (taxonomy slugs via `mapCategories`), occurrences (startsAt, endsAt, price, ticketUrl, soldOut, onSaleAt, optional per-showing venue) and a small `raw` payload stored on the source row.

### Rules the runner enforces

- **Identity**: `sources` is unique on (source_name, kind, external_id). The same external id always updates the same event; a new id creates one. Occurrences upsert on (event_id, starts_at).
- **Unchanged skip**: a content hash of the normalised event is stored on the source row. Same hash → only `last_seen_at` is bumped (counted as "skipped").
- **Admin edits win**: `events.locked_fields` lists every field an admin changed in the admin UI. Ingest removes those keys from its update. The event page shows the locks and can clear them. Venues only ever get empty fields filled in, so venue edits are safe by construction.
- **Venues**: matched with `VenueMatcher` against all existing venues (name key with stop words and hall suffixes stripped, then coordinates within 150 m, then similarity). No match → created with `needs_review = true`, which puts it in the admin review queue (approve, or merge into an existing venue). Seed venues are never flagged.
- **Stale showings**: after a complete run, future occurrences of that source's events not seen in the run are set to `cancelled`. Never after a partial run (deadline, `--limit`, more than half failing, or an empty result), so a bad crawl cannot hide live events.
- **Duplicates across sources**: for every created/updated event, other sources' events with a showing within 36 h are compared. Title similarity ≥ 0.92 + same venue + start within 15 min → merged automatically (keeper: real over seed, admin-edited over untouched, then older; the other event's sources, occurrences, saves and categories move over, empty fields are filled, the loser is deleted). Title ≥ 0.70 (≥ 0.85 when neither has a venue) → `event_duplicates` row, pending, shown in `/admin/yfirferd` with "Sameina" / "Ekki sama".
- **Runs**: every run writes an `ingest_runs` row (trigger cron/manual/cli, status, counts for fetched/created/updated/skipped/failed/cancelled/merged/requests, error, last 300 log lines).

### Pictures, coordinates, kinds

After every CLI run the runner classifies kinds, detects ages and access, geocodes up to 15 venues and stores up to 40 pictures. A Vercel cron ingest does not download pictures: that fetch is the batched `pnpm ingest -- images` script. The full passes are CLI commands:

```powershell
pnpm ingest -- classify            # kinds, ranges, cadences, ages, access, film posters
pnpm ingest -- geocode --limit 200 # drop coordinates outside Iceland, Nominatim for the rest, regions
pnpm ingest -- images --limit 400  # batched: feed image, event-page image, venue photos, crests; prints coverage
pnpm ingest -- coverage            # image coverage per source, category and kind
pnpm ingest -- upload-local [--dry-run]  # move pictures a run wrote to apps/events/public/media into Blob and rewrite their URLs (DEPLOY.md)
pnpm ingest -- images-widths [--dry-run] # add 320 and 640 px files to pictures stored before round 34, in the same store (DEPLOY.md)
pnpm ingest -- fix-data            # alias venues, classify, geocode, dedupe, images, importance, coverage: the release pass
```

Environment: `BLOB_STORE_ID` with Vercel's OIDC token `VERCEL_OIDC_TOKEN` (Vercel Blob; both come from Vercel, locally via `vercel env pull`, see DEPLOY.md; without them on Vercel nothing is stored and cards use generated posters), `BLOB_READ_WRITE_TOKEN` (classic token, optional), `MEDIA_DIR` (development folder, default `apps/events/public/media`), `MEDIA_DISABLED=1`.

Rights: the event page image is read from the event's own URL, including grapevine.is and the regional Visit sites, and never from social networks. robots.txt is honoured. The batch allows at most two requests at a time per host and at least 500 ms between them (or the host Crawl-delay). A logo, a placeholder, or a picture shared by three or more events of one source is rejected. Wikimedia Commons photos stay on venues and carry their licence and author in `images.credit`. Pictures are stored once, resized, and served from our own storage; the original URL is kept only as the identity. The credit on an event picture is the source name.

### KKÍ: applying for API access

kki.is has no readable fixtures: the schedule widgets load from Baskethotel (`widgets.baskethotel.com`) and MBT (`web1.mbt.lt`) with a client key embedded in the federation's pages, and using that key would be using someone else's credential. The adapter `kki.is` is written against a JSON fixtures feed and accepts the common field spellings (Baskethotel/Genius Sports game objects, or a plain list with `homeTeam`, `awayTeam`, `startTime`, `competition`, `venue`, scores, logos).

To get a key: write to KKÍ's office (kki@kki.is, Körfuknattleikssamband Íslands, Laugardal, 104 Reykjavík) and ask for read access to the fixtures and results feed for all competitions (Subway-deildir, 1. deild, bikar, yngri flokkar, landslið) for an Icelandic event listing that links every match back to kki.is. Ask for the feed URL, the key and how it is sent (bearer header or query parameter). Then set, in Vercel and in `.env`:

```
KKI_API_URL=https://…/games?…        # the feed
KKI_API_KEY=…                        # the key
KKI_API_KEY_PARAM=key                # only if the key goes in a query parameter instead of "Authorization: Bearer"
```

and run `pnpm ingest -- kki.is --dry-run --limit 5` to check the field mapping (adjust `normaliseGame` in `adapters/kki.ts` if their names differ), then `pnpm ingest -- kki.is`. The cron entry already exists in `vercel.json`.

### HSÍ: asking for permission or a feed

Since 22 Dec 2026 hsi.is's robots.txt disallows `/api/`, the only place its fixtures can be read from (see the hsi.is note above). The adapter is disabled until HSÍ answers. Draft to send from the site's own address to **hsi@hsi.is** (Handknattleikssamband Íslands, Engjavegur 6, 104 Reykjavík, the address on hsi.is). Fill in the bracketed parts before sending:

> **Efni:** Beiðni um leyfi til að birta leikjadagskrá HSÍ á miðar
>
> Góðan dag,
>
> Ég rek miðar, íslenskan vef sem safnar saman viðburðum á Íslandi á einn stað: tónleikum, leiksýningum, bíói og íþróttaleikjum. Fram til þessa höfum við sýnt næstu leiki meistaraflokka í handbolta (Olís-deildir, Grill 66-deildir, 2. deild og bikar) með dagsetningu, tíma, keppni, íþróttahúsi, liðum og merkjum félaganna. Hver leikur vísar beint á leikjasíðuna á hsi.is.
>
> Gögnin sóttum við einu sinni á sex klukkustunda fresti úr sömu slóð og síðan „Næstu leikir“ notar (/api/hsi/matches/M/upcoming). Nú bannar robots.txt á hsi.is aðgang að /api/ og við virðum það. Við erum því hætt að sækja gögnin og leikirnir hverfa af vefnum okkar þegar þeir eru liðnir.
>
> Okkur langar að halda handboltanum inni og spyrjum því:
>
> 1. Megum við sækja næstu leiki úr /api/hsi/matches/ eða annarri slóð sem þið bendið á, til dæmis einu sinni á sex klukkustunda fresti og undir auðþekkjanlegu User-Agent (midar-ingest)?
> 2. Eða er til gagnastraumur (JSON, iCal eða annað) sem þið viljið frekar að við notum, hugsanlega með lykli?
>
> Við sýnum aðeins staðreyndir um leikina, vísum alltaf á hsi.is sem uppruna og hættum hvenær sem þið óskið. Ef þið setjið skilyrði, til dæmis um tíðni, merkingar eða tengla, förum við eftir þeim.
>
> Með fyrirfram þökk og kveðju,
> [nafn]
> miðar, [slóð vefsins]
> [netfang og sími]

When they answer yes: keep their reply (date, who, what was allowed). If they allow `/api/` by an exception in robots.txt, delete `disabled` in `adapters/hsi.ts`, put the cron entry back in `apps/events/vercel.json` (`/api/cron/ingest?source=hsi` at `20 1-23/6 * * *`), and run `pnpm ingest -- hsi.is --dry-run --limit 5`. If robots.txt still disallows `/api/`, the HTTP client will refuse it whatever they wrote. Then ask them to add an `Allow:` line or to give a feed on another path. If they offer a feed, point `fetchHsi` at it.

### Running

```powershell
pnpm ingest -- --list                    # adapters
pnpm ingest -- tix.is --dry-run --limit 5 # parse only, print a table (add --json for full events)
pnpm ingest -- hvirfill.reykjavik.is     # real run against DATABASE_URL
pnpm ingest -- all                       # every enabled source; see below
pnpm ingest -- strip-editorial         # apply the content policy to older data
pnpm ingest -- recategorize            # category fallback over uncategorised events
pnpm ingest -- cleanup-venues          # placeholders, merges and approvals for the review queue
```

`pnpm ingest -- all` runs every enabled source in turn and ends with one line on stderr, e.g. `ingest all: 20 of 21 source(s) ok; failed: graenihatturinn.is (…); disabled: hsi.is`. It exits 0 when at least one source succeeded and 1 only when every source failed, so one broken source does not make the whole run look failed. A single named source still exits 1 when it fails. Naming a disabled source (`pnpm ingest -- hsi.is`) makes no request and reports `disabled: <reason>`.

Admin: `/admin/innlestur` (per-source status, last run, counts, "Keyra núna", recent runs with logs; a disabled source shows „Óvirk“ with its reason and no run button) and `/admin/yfirferd` (new venues, possible duplicates).

Cron: `GET /api/cron/ingest` with `Authorization: Bearer $CRON_SECRET` (the header only; `?secret=` is refused so the secret never lands in logs). `?source=tix` runs that one adapter with a 270 s budget; the full name (`tix.is`) or any part of it before the TLD works (`hvirfill`, `kopavogur`, `westfjords`); an unknown name answers 400. Without `source` it falls back to running adapters longest-waiting first within 280 s. Vercel sends the bearer header itself when `CRON_SECRET` is set in the project.

`apps/events/vercel.json` has one schedule per source, each every six hours, staggered so no two overlap (slowest runs in the last round: grapevine 205 s, Kópavogur 171 s, tix 153 s):

| Minute past hours 0, 6, 12, 18 | Source | | Minute past hours 1, 7, 13, 19 | Source |
|---|---|---|---|---|
| :00 | tix | | :00 | south |
| :05 | hvirfill | | :05 | east |
| :10 | kopavogur (15 min slot to itself) | | :10 | visitreykjanes |
| :25 | grapevine | | :15 | icelandairwaves |
| :35 | nordichouse | | :20 | (free: hsi disabled 2026-12-22) |
| :40 | visitakureyri | | :25 | ksi |
| :45 | northiceland | | :30 | bioparadis |
| :50 | westfjords | | :35 | sambio (28 listing requests, ~60 s) |
| :55 | west | | :40 | smarabio |
| | | | :45 | laugarasbio |
| | | | :50 | graenihatturinn |
| | | | :55 | kki (yields nothing until a key is set) |

Every run also upserts the category taxonomy, so a fresh production database gets its categories from the first run.

Environment: `CRON_SECRET` (required for the cron route), `HIDE_SEED_EVENTS=1` (hide the dev seed on the public site), `INGEST_USER_AGENT` (override the UA), `INGEST_GRAPEVINE_MAX_DETAIL` (detail pages per run, default 60).

### Adding a source

1. Probe it: robots.txt, feeds (`<link rel=alternate>`, `.ics`), JSON-LD, `wp-json`, Next/Nuxt payloads. Record it in the table above.
2. Write `src/adapters/<host>.ts` exporting an `Adapter`; use `ctx.http`, `ctx.now`, `ctx.known` (previous raw payloads), `ctx.log`, and call `ctx.markPartial()` if you stop early.
3. Add it to `registry.ts`. Dry-run it, then run it for real and check `/admin/yfirferd` for venue matches.
