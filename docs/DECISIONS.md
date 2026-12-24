# Decisions

Structural calls for this product, newest last. Each entry has a date and the reason.

## 2026-12-21: Restaurant booking pages and their share images

Bergur asked to list restaurants that take bookings through Dineout or Noona, link Bóka borð to that restaurant's own booking page, and use the share image those pages publish. The credit is Mynd: [staðurinn] / [dineout.is|noona.is]. A removal request is recorded in docs/restaurant-image-removals.txt and that image is then left out.

## 2026-12-21: Food, cinema and chat pages answer the review on pull request 28

The food page leads with restaurants in Reykjavík. Area chips start with Reykjavík and nearby towns, and dative place names collapse to the nominative. Addresses write the postcode and town without a comma. Film dates keep the month lowercase. A missing photo uses a short banner. Halls are titled as halls. The chat field is 48 px and the empty page shows tonight.

## 2026-12-21: Category and detail pages lead with the next useful action

Cinema times are links. Restaurants with a booking link come first, and area and cuisine chips filter the list. Stays and halls list published places with area chips, and a stay has its own page from the stored facts. The concierge answers ten common questions from those same listings. A table-booking link is kept only when it opens a booking page.

## 2026-12-21: Review fixes on the quality round

Idea chips fade only on a side that still hides a chip, and not at all when the row wraps. Evenings with a real photo come first. Commons has licensed Kringlan photos, but none is a usable picture of Sambíóin Kringlunni: the files are a mall interior with shoppers, a walkway, a McDonald's counter, or an exterior with a burned-in watermark. The designed fallback stays. Date headings read "21. des." and "21 Dec". Calendar subscription is one button with a menu. An evening plan is shown only when the restaurant has a real booking page.

## 2026-12-21: Quality round keeps every label readable

Card and chip text wraps. A price is never cut with an ellipsis. Idea filters scroll in one row on a phone and wrap on a wide screen. The language switch from `/en/ideas` returns to `/hugmyndir`. Detail pages publish Restaurant, LocalBusiness and BreadcrumbList data. A missing hall list says so and links to the event list. The map library loads only after the visitor presses Show map, so detail pages stay fast on a phone.

## 2026-12-21: Keep the existing monorepo and Plakat system

The live site already has real event data, stable URLs, ingest, maps and filters. Rebuilding would throw that away. New work extends `apps/events`, `packages/db` and `packages/ingest`. The Plakat identity (warm paper, ink, one red accent) stays, because it is already independent of any booking partner.

## 2026-12-21: Public name stays miðar

The product is expanding from events toward eating out, stays and rooms, but the live name, preview host and existing URLs are miðar. A rename before a domain decision would split search and shared links. The wordmark stays `miðar.` with the red stop. No partner name, logo or colour enters the interface.

Logo direction: the wordmark only, lowercase, Archivo, the stop in `#d8321f`. No symbol that could be read as another company's mark.

## 2026-12-21: Home is Í dag, with real listings only

The front page leads with what is still on today, plus Í kvöld and Um helgina. Listings come from the existing database of ingested sources. Seed rows stay hidden when `HIDE_SEED_EVENTS=1`. Nothing is invented when a category has no verified source.

## 2026-12-21: Do not scrape ARVO

On 21 December 2026 arvo.is published no OpenAPI document, no MCP server card and no developer page. `robots.txt` disallows `/api/` and `/dashboard/`. The user terms forbid large-scale automated collection without permission. Public HTML pages and the sitemap exist, including a few ticket pages with schema.org Event data, but those are not a booking API. The partner adapter reads `ARVO_API_KEY` and `ARVO_API_BASE` at runtime and returns no listings until a documented public endpoint is granted. `/api/` is not called.

## 2026-12-21: Dineout is link-only until a permitted feed exists

`dineout.is` robots.txt allows `/`. The terms of use do not grant reuse of the restaurant catalogue, and the search page is a client-rendered app with no public availability feed found. Restaurant cards are not published from Dineout in this release. A later adapter may store name, place and a link to the original page only, never images or full descriptions, and only after a second terms check.

## 2026-12-21: Harpa, Borgarleikhúsið and Þjóðleikhúsið stay covered through Tix

Harpa and Borgarleikhúsið disallow `/api/`. Their public programmes are already sold through tix.is, which the existing adapter reads. Þjóðleikhúsið (`leikhusid.is`) allows public pages except WordPress admin. Those houses are not crawled separately while Tix already carries the ticketed showings.

## 2026-12-21: Indoor or outdoor filter waits for source data

No current source states indoor or outdoor reliably. A filter that cannot be answered would hide real events or invent a fact. The control is omitted until a source provides the field.

## 2026-12-21: Natural-language search maps onto existing filters

A phrase such as "í 101 í kvöld" becomes time, postal code and category filters. A dinner request with no restaurant listings shows an honest empty state instead of unrelated concerts.

## 2026-12-21: ARVO testing uses staging only

Bergur owns ARVO and granted permission to build and test. The adapter may call `https://arvo-staging.fly.dev` only. `arvo.is` and `arvo.events` are refused in code. Staging MCP answered without a key. `ARVO_API_KEY` is still read when set. Holds and booking requests stay off unless `ARVO_ALLOW_HOLDS=1`, and this work does not set that flag. Staging vendors are not shown on the public site.

## 2026-12-21: Phrase search says what it understood

The home search uses the example placeholder. After a phrase, the page lists the time, postal code, category and kids filter it applied. English phrases such as "concerts tonight" use the same parser. The map stays on the home, including `/en`.

## 2026-12-21: The html lang follows the URL

`/en` pages were served with `<html lang="is">`. The proxy now sets `x-midar-lang`, and the root layout writes `en` or `is` on `<html>`. Canonical and hreflang alternates were already emitted by page metadata; this change does not replace them.

## 2026-12-21: Structured data follows real listing types

Event pages already emit schema.org Event, SportsEvent, ScreeningEvent or ExhibitionEvent. A zero price is left out of the Offer. Restaurant and LodgingBusiness are not emitted, because no restaurant or lodging listing is published. The home page emits WebSite. The sitemap lists each Icelandic URL with `is`, `en` and `x-default` alternates.

## 2026-12-21: The evening planner uses published listings only

`/spjall` reads the visitor's phrase, searches the same event index as the site, and links to the original ticket page when one is stored. It does not invent a time, a price or a restaurant. ARVO staging search runs only when `ARVO_CONCIERGE=1`, outside production, and never calls hold or booking tools. No model key is configured, so the planner is the phrase parser plus the listing search.

## 2026-12-21: No restaurant catalogue until a permitted source can be read

Dineout stays link-only. Tripadvisor, ja.is and Visit Reykjavik are not ingested, because reuse is unclear or the pages are editorial. OpenStreetMap allows reuse with attribution, but the public Overpass endpoints did not return a usable extract from this environment, and the map site asks not to be scraped. The food page keeps showing food events only.

## 2026-12-21: An empty category window shows the next dated events

Category pages look 14 days ahead by default. Food events can all fall after that window, and the page then said nothing was on that day. When the default view is empty and later events exist, the page lists those next events and says the next 14 days are empty. A chosen day still shows the empty-day message.

## 2026-12-21: Restaurants come from OpenStreetMap facts

The food page lists OpenStreetMap restaurants that have a name and their own website. The line under the name uses only tagged address and cuisine. Opening hours are shown only when tagged. No price is shown. The page credits OpenStreetMap contributors under the ODbL. The snapshot is committed so a preview does not depend on a live Overpass call.

## 2026-12-21: The concierge stays rule-based until a provider is configured

`CONCIERGE_LLM_PROVIDER=openai` plus `CONCIERGE_LLM_API_KEY` or `OPENAI_API_KEY` lets the planner write a short intro. The listings still come from the event search. An intro that names a listing the search did not return is dropped. If the provider or the key is unset, the page stays on the rule-based reply. The key is not committed.

## 2026-12-21: Restaurant refresh uses the Geofabrik extract

The first snapshot came from an unofficial Overpass mirror because the official endpoint failed. The recurring refresh now downloads the Geofabrik Iceland extract and filters it with osmium. Official Overpass is retried only if that extract cannot be processed. The weekly workflow uploads the new snapshot and does not write to `main`.

## 2026-12-21: Cuisine tags are shown in the page language

OpenStreetMap cuisine tags are translated for the Icelandic page and written in English on `/en`. A tag with no translation stays readable and is not guessed.

## 2026-12-21: Category colours and muted text meet AA on paper

Lighthouse at 390 px flagged category ink, poster labels and muted footer text below AA. Light-theme category colours that failed were darkened, muted text was darkened, and poster labels no longer use reduced opacity. The brand dot stays `#d8321f`. Small red text uses a darker red. Filter links use `aria-current`, and date links take their name from the visible date.

## 2026-12-21: Poster titles wrap between words

Generated posters used `overflow-wrap: anywhere`, so Icelandic titles broke inside a word on a narrow card. Titles now wrap at spaces, use hyphenation when the browser has it, and shrink so the longest word fits. The full title stays on the card below.

## 2026-12-21: The weekly restaurant refresh opens a pull request

The OSM workflow used to upload the snapshot as an artifact only. It now opens a pull request on `cursor/osm-restaurants-refresh-5e80` with the refreshed JSON. It does not push to `main` and does not merge.

## 2026-12-21: Stays come from OpenStreetMap, halls stay on staging

`/gisting` lists OpenStreetMap hotels and guest houses that have a name and their own website. `/salir` shows ARVO staging venues only in development. Neither page invents a price or says a room is free.

## 2026-12-21: Gift cards stay unlisted until a permitted source names the page

No gift card URL was present in the OpenStreetMap extract or in the staging vendor search. The gift card page says that, and lists nothing.

## 2026-12-21: miðar points at gefagjof.is and does not keep a gift catalogue

gefagjof.is is the gift card site. `/gjafabref` and `/en/gjafabref` show six highlights and a clear link to the full selection. There are no per-gift pages on miðar, so no gift URLs needed a redirect. The highlights are facts already read from the public gefagjof.is pages: name, seller, place and stated price. Images are not copied.

`GEFAGJOF_FEED_URL` is optional. When it is set, the page reads that JSON feed and keeps at most six highlights. If the variable is unset or the feed fails, the static highlights stay. The page revalidates every hour. On 21 December 2026 gefagjof.is published no JSON feed.

## 2026-12-21: ARVO base URL and key come from env

The adapter reads `ARVO_API_BASE` and `ARVO_API_KEY`. When the base URL is unset, preview and development use the staging default. Production never falls back to staging. Until the next ARVO production release, production runs with both variables unset and ARVO stays off. The public pages keep their static listings. A missing variable, a timeout, a failed call or a bad response hides ARVO sections and does not fail the page. Calls time out after 4 seconds.

In production the adapter rejects a base URL that contains `staging` or `fly.dev`. It also drops a vendor, event or item whose fields contain an explicit marker: `GROK TEST`, `grok-test`, `[TEST]` or `staging`. A bare `test` is not a marker, so a real name such as Contest House stays. No staging response is written into committed JSON or generated into the production build. `ARVO_CONCIERGE=1` can show ARVO sections in production only after the production variables are set. `hold_table` and `request_booking` are never called. Tests do not call the production host.

## 2026-12-21: Date plans use published listings only

`/deit` and `/en/date` build two or three evening plans from restaurants in the OpenStreetMap snapshot and events already in the database. A plan pairs a restaurant with a nearby event. The restaurant step has no invented time. Distance is calculated from stored coordinates and shown only when both points exist. Budget filters only split events by whether a price was stated. The page does not print a price and does not call anything free. "Deit í rigningu" means indoor events. "Ódýrt en gott" is left out, because cheap cannot be backed without stating prices. The plan state lives in the query string. `/spjall` uses the same planner.

## 2026-12-21: Restaurant actions are Book, Call or Website

Every restaurant card and restaurant page shows one primary action. The label is "Bóka borð" only when the stored website is a booking path or a Dineout URL, or when an ARVO booking URL is already known. Otherwise the action is "Hringja" when a phone is stored, or "Vefsíða". There is no dead button. Dineout is link-only and was not crawled for booking URLs. ARVO booking stays hidden while the production ARVO variables are unset. Holds and booking requests are not called.

## 2026-12-21: Ideas for tonight replace the date page

The public name is "Hugmyndir fyrir kvöldið" and "Ideas for tonight". The stable URLs are `/hugmyndir` and `/en/ideas`. `/deit`, `/en/date`, `/en/deit` and `/en/hugmyndir` redirect there. The page opens on three evenings for tonight in Reykjavík. A visitor can share location; if they deny it, Reykjavík stays. A plan never leaves the chosen town. Restaurants with a stored booking link are preferred. A phone number is only the fallback. The restaurant stop has no invented clock time. A price appears only when the event source stated one. No licensed restaurant photo was available, so restaurant cards and idea cards without a stored event picture use the designed poster, not an AI image.

## 2026-12-21: One category row, and headings are not clipped

The home page no longer repeats the category bar. Display headings use a line height that keeps Icelandic accents inside the line. Scroll padding clears the sticky header and the bottom bar, including safe-area insets.

## 2026-12-21: Local verification uses Postgres, production data stays on Vercel

This environment had no `DATABASE_URL`. A local Postgres holds a fresh ingest of allowed sources so the home can be built and screenshotted. The Vercel preview uses the project's existing environment. Production settings, domains and DNS are not changed.

## 2026-12-21: Hide a missing or zero price

A stored price of 0 was shown as "Frá 0 kr." when the maximum was higher. Zero is treated as missing. The card shows a price only when the source stated a positive amount. The site does not call a listing free from a zero or a missing price.

## 2026-12-21: Ongoing listings stop at their end date

"Í gangi núna" could keep a show whose end date had passed if a later occurrence was still stored. The rail now drops an item whose `range_end` is before today. An end date in another year includes the year, so "til 12. des." is not read as a date that has already passed.

## 2026-12-21: One Sambíóin chip per minute

The showtime parser now treats two cards in the same cinema at the same minute as one showing. The listing also drops a repeated start time before the chips are drawn.

## 2026-12-21: Date lists keep thin cards, lower down

A date-sorted list still shows every matching event. When two events start at the same time, the one with a picture and a stated price comes first. Day lists use the same tie break after importance.

## 2026-12-21: Venue photos ship with the site

Production cannot depend on a local image folder or a manual ingest. Licensed venue photos are committed as WebP files, and the manifest records author, licence and source URL. The card serves those files through next/image. A database image is used only when the committed manifest has no photo for that venue. Film posters from distributors are not used while no distributor licence or TMDB key is recorded. ARVO vendor images stay behind the partner API and are not shown while that API is unset.

## 2026-12-21: Walking time uses venue coordinates

A walk is haversine distance times 1.3, at 80 metres a minute, rounded up, with a minimum of 2 minutes. Cinemas, Harpa and the theatres use a small coordinate table checked against OpenStreetMap. A missing point or a city centroid hides the walking time, and that pair is not treated as close. MAR Seafood in Reykjavík is at Frakkastígur 8b, which is the address the restaurant publishes. Flatey in Kringlan is the branch next to Sambíóin Kringlunni.

## 2026-12-21: One card per work and day

Home, category lists and the cinema rail were repeating the same film once per cinema. Listings are grouped by normalized title and date. The card shows the showtimes and the cinemas, plus how many showings are that day.

## 2026-12-21: Pictures need a recorded display licence

Unsplash stand-ins and re-hosted ticket images are not shown, because the ticket terms do not grant republication. A Wikimedia photo is shown only with its credit. Otherwise the card uses the pattern fallback.

## 2026-12-21: Evening ideas name the outing, not the two listings

A plan title is built from the restaurant's cuisine tag, the event category and the area, for example "Pasta og bíó í miðbænum". The card then lists both stops with a dinner time set before the event start and inside stated opening hours, plus a walking time. The main action is booking the table when a real booking URL was found on the restaurant site or a Dineout page. A phone number is only a secondary fallback. Public copy does not call a listing free. Opening hours are shown in Icelandic or English, and the OpenStreetMap credit stays in a short note.

## 2026-12-21: Booking addresses keep the published postcode

A Dineout page publishes zipCode, and that postcode is stored. Noona publishes the street and town without a postcode, so the postcode is taken from an OpenStreetMap address point with the same street and house number in the Geofabrik extract, and only when that match is unique. A town name is never turned into a postcode. If the postcode stays unknown, the address leaves it out. The food page says the places take bookings online, card photos use a 16:9 frame, and the area and cuisine chips wrap so none is cut off. A bakery, cafe or bar keeps that label when Dineout, a Noona listing, or the matching OpenStreetMap tag states it.

## 2026-12-21: Phone filters scroll, and English pages use English slugs

On a phone each filter group is one horizontal row. The fade sits on the edge and does not take taps, and the last chip can scroll fully into view. From 820 px the chips wrap. The category bar scrolls with the same fade, and at 1440 px a Meira or More button holds any item that does not fit. Evening plans prefer a Dineout or Noona restaurant and show that restaurant's photo with its credit. English pages use English slugs such as /en/food-and-drink. The old /en paths answer 308 to the new slug.

## 2026-12-21: Every card uses a source image or a designed poster

Bergur decided that every card shows a real image, using the picture the source itself publishes. That extends the Dineout and Noona share-image rule to cinemas, ticket pages and venue sites. The stored row keeps the source URL and the page in the credit link. The credit reads Mynd or Photo and the publisher. A request to remove an image goes in docs/image-removals.txt. The weekly image cron drops a picture whose source no longer answers. When no picture is stored, the card draws a typographic poster in the category colour, with the title, venue and date, and no skeleton bars.

## 2026-12-21: The home leads with columns, not a headline

Bergur rejected the home headline "Hvað er að gerast í dag". The page now opens with a one-line dateline (the weekday and date, then Reykjavík, or the town in the URL when the visitor has chosen one). It does not ask for the device location. Under that sit the search field and Í dag / Í kvöld / Um helgina. A mosaic of real pictures follows, then three columns (tonight, tomorrow, the weekend) that become tabs on a phone, then image rails for concerts, cinema, table booking, kids, and theatre. A rail with fewer than three real items is left out. Filters sit behind Síur. The list and map stay as icons. Evening ideas are wide cards, and a walking time is shown only when both coordinates are known.

## 2026-12-21: A published image URL is shown when it answers

Upcoming events that had no stored file still published an image URL on the feed (Hvirfill, Sambíó, Smárabíó, Laugásbíó). Each of those URLs answered. The card shows that URL through next/image, with the host as the credit, and draws the typographic poster only when neither a stored file nor a live URL exists. The ingest still prefers the feed URL, then og:image or twitter:image, then JSON-LD Event.image, then a large image in the page, then the ticket page, then the venue's own page.

## 2026-12-21: Cinema times stay on one day, and the time tabs match

A fallback cinema list was mixing several days into one row of clocks. Each cinema now shows the first upcoming day, labelled, and a link to the other days. The film page gives every day its own row. Genre lists in Icelandic are sentence case. Í dag, Á morgun and Um helgina use the same segmented control on the cinema page and every category page. A category tag on a photo uses ink on paper in both themes. The home column Í kvöld lists a start from now, with 15 minutes of grace, until 04:00, and a show whose published end is still ahead. A start with no end that is already over is left out. When fewer than five remain, tomorrow's rows follow under Á morgun. An empty evening stays on the page with links to the cinema and table booking.

## 2026-12-21: Ten UX fixes on the quality round

Bergur accepted all ten. Targets that people tap are 48 px, with 8 px between them. An active coloured chip uses ink text in the dark theme. A photo card is one link across the whole picture, and the save button stays above it. The time control is a navigation of links, not tabs. The home has one search field. Showtimes with a ticket open that ticket, and the others jump to that day on the film page. The five mosaic items are not repeated in the columns. Rails can be scrolled with 48 px buttons from 820 px. The cinema date tabs show the day number, and an empty today is not marked current. Loading skeletons respect reduced motion, and an error offers a 48 px retry.

## 2026-12-21: An event picture has to be the event's own, and at least 600 px

A venue photo is a display fallback, not the event's stored image, and ingest no longer copies it onto the event. og:image is downloaded when the event is created and again by the image cron, rejected under 600 px or wider than 2.5:1, and stored as WebP and AVIF. The card reads that stored picture first, then the committed manifest. A card with neither stays on the typographic poster and out of the mosaic and the rail heads.

## 2026-12-21: A committed manifest resolves card images

The preview database does not point event rows at the shipped `/media` files, so cards there fell back to the venue photo. `src/data/image-manifest.json` maps a source URL, a page URL, a published image URL, a film key, a slug and a title to those files. A stored database picture still wins when it is a real file. A Dineout or Noona id maps to the shipped restaurant photo. A venue photo is only used when neither the database nor the manifest has the card's own picture.

## 2026-12-21: Stored pictures ship with the site, and a logo is not a photo

A published image URL is not shown. The preview had no `/media` files because that folder was gitignored, so the cards drew the poster while a local server still had the files. The stored WebP variants are part of the deployment. A file under 600 px, a banner wider than 2.5:1, a provider logo, or a blank placeholder is treated as no image and the card uses the typographic poster. The poster states the category once, on the spine, so it does not repeat the title. The wide home does not pad Í kvöld from tomorrow, because Á morgun is beside it. A phone tab may. A film with two language cuts is one card. A long-running listing appears once under Stendur yfir. An evening plan title uses a colon before the place name so the sentence does not need a dative. English film pages map genres and leave out an Icelandic-only description. Old film paths with a space answer 308 to the slug.

## 2026-12-22: Gæðaumferð 32 (PR #32)

Ábyrgðaraðili allra liða hér: Claude lagði til, Bergur samþykkir eða hafnar í PR #32.

### Ein færsla á síðu, talin eftir verki
- **Ákvörðun:** Forsíðan raðar mósaík, dálkum og rásum eftir „verki“: titli án tungumálsmerkis („ÍSL. TAL“, „(enskt tal)“, „ÍSL.TAL - …“). Verk sem birtist ofar kemur ekki aftur neðar, og rás sýnir verk einu sinni þótt það sé á mörgum dögum. Rás sækir 36 kandídata svo hún fyllist eftir útilokun; rás með færri en 3 er falin.
- **Ástæða:** Sama sýning kemur frá fleiri en einni veitu (Tix og Hvirfill) með ólík auðkenni, svo útilokun eftir auðkenni dugði ekki („Jóladraumar“).
- **Afturkallanlegt:** Já, `keyOf` í `placeHomeItems` og `RAIL_POOL` í forsíðunni.

### Tungumálsútgáfur kvikmyndar eru eitt spjald
- **Ákvörðun:** Útgáfur sömu myndar sameinast í eitt spjald með merki: „Ísl. tal“, „Enskt tal“, og „Upprunalegt tal“ þegar ómerkt útgáfa sameinast merktri. Ómerkt útgáfa er ekki kölluð ensk, því tungumálið er ekki gefið upp.
- **Ástæða:** Ekki má búa til gögn; „Upprunalegt tal“ er satt um ómerkta skráningu.
- **Afturkallanlegt:** Já, `languageCut` og `mergeCuts` í `lib/group-listings.ts`.

### Stendur yfir á flokkasíðum
- **Ákvörðun:** Verk sem er á 4 eða fleiri dögum í 14 daga glugganum (talið í gagnagrunni áður en dögum er skorið við 16 færslur), eða með birt tímabil í 14 daga eða lengur, fer í „Stendur yfir“ og hverfur úr daglistanum og úr „Í gangi núna“.
- **Ástæða:** Útkall, VÍSUR SVANTES og vikulegir tónleikar voru undir hverjum degi. Þriggja kvölda tónleikaröð á áfram heima í daglistanum.
- **Afturkallanlegt:** Já, `LONG_RUN_DAYS`.

### Leikhús og uppistand: aldrei tónleikar, en söngleikir mega vera
- **Ákvörðun:** Rásin tekur aðeins viðburði í leikhúsi eða uppistandi. Viðburður sem er líka merktur tónlist er útilokaður, nema titillinn segi söngleikur eða musical.
- **Ástæða:** Í gögnunum eru söngleikir (Moulin Rouge!, Urinetown) merktir bæði tónlist og leikhús; strangt bann hefði tekið þá út.
- **Afturkallanlegt:** Já, `isStage`.

### Allar gamlar slóðir svara 308
- **Ákvörðun:** Allar tilvísanir í proxy (hugmyndir, gamlar enskar slóðir, kvikmyndir með bili, sameinaðir viðburðir) og í API svara 308 í einu skrefi. Reglurnar eru í einu falli, `legacyRedirect`, með prófum.
- **Ástæða:** Reglan „gamlar slóðir fá 308“. /en/hugmyndir fer beint á /en/ideas.
- **Afturkallanlegt:** Já.

### Forsíðan er utan hleðslumarka
- **Ákvörðun:** Allar síður nema forsíðan eru færðar í leiðarhópinn `app/[lang]/(sections)` sem á `loading.tsx`. Slóðir breytast ekki. Forsíðan er því ekki innan Suspense og myndin birtist strax.
- **Ástæða:** Í Lighthouse beið aðalmyndin í um 775 ms falin í Suspense áður en React birti hana (LCP 5,2 s, einkunn 80). Án marka: LCP 1,7 s, einkunn 99 til 100.
- **Afturkallanlegt:** Já, en þá kemur töfin aftur.

### Aðeins latin-hluti leturgerða
- **Ákvörðun:** Leturgerðirnar þrjár hlaða aðeins `latin`; allir íslenskir stafir eru á bilinu U+00C0 til 00FF. Síur í biðlara lesa `lib/filter-params.ts` svo zod fer ekki í JavaScript vafrans.
- **Ástæða:** Þrjár leturskrár og um 34 KB af JavaScript færri fyrir fyrstu mynd.
- **Afturkallanlegt:** Já.

### Texti
- **Ákvörðun:** Matargerð byrjar á hástaf á báðum málum („Borgari“, „Burger“). Í stað „í“ + nafn sem þyrfti þágufall kemur tvípunktur („Matur og bíó: Grasagarðurinn í Reykjavík“, „Viðburðir: …“), nema þágufallið sé þekkt („Viðburðir í Hörpu“). Á ensku eru aðeins kortlagðar kvikmyndategundir sýndar (Hasar er Action, ekki Thriller), og íslensk lýsing kvikmyndar er falin á ensku viðburðasíðunni. Ljósmyndaþökk sem er slóð sýnir aðeins lén.
- **Ástæða:** Engin beyging á óþekktu nafni, ekkert ómeðhöndlað íslenskt orð á enskri síðu, engin hrá slóð á spjaldi.
- **Afturkallanlegt:** Já.

### Litur texta á flokkalit fer eftir þema
- **Ákvörðun:** Texti á flokkalit (veggspjald, borði, tákn) notar `--on-cat`: hvítur á dökku litunum í ljósu þema, nær svartur á björtu litunum í dökku þema og á gulu uppistandi.
- **Ástæða:** Lighthouse fann 1,69:1 og 2,19:1 á veggspjöldum í dökku þema. Nær svartur nær að minnsta kosti 4,5:1 á öllum dökku litunum.
- **Afturkallanlegt:** Já.

## 2026-12-22: Hydration #418 on the home: no explicit <head>, Suspense boundaries per part
**Ákvörðun:** The root layout no longer renders a `<head>` element. The theme script is an inline `<script>` as the first child of `<body>` (it still runs before anything paints). `<html>` keeps `suppressHydrationWarning` because that script sets `data-theme` on it. The home is three Suspense boundaries (search and filters, hero and mosaic, everything below), and the header and bottom nav have one each. `HeaderSearch` (which returned null from `usePathname()`) is gone: the header search always renders and hides on the home through CSS (`body:has([data-home]) .header-search`), so the server markup decides.
**Ástæða:** About one Lighthouse run in 20 to 30 threw React #418 (`args[]=HTML`) on `/` or `/en`; React then re-rendered the whole page on the client and LCP went from 1.7 s to 6 s (score 72 to 76). A probe in the local React DOM build (the function that throws #418 logged its fiber and the DOM node it was given) caught it twice: React was hydrating `<div lang="is">`, the first element of `<body>`, against `<meta charset="utf-8">`, the first child of `<head>`. React's hydration cursor was still inside `<head>`, the only part of our tree that existed only because the layout rendered `<head>` itself. It shows up only when hydration yields at that point, which is why scripted loads never hit it. With no explicit `<head>`: 0 #418 in 60 Lighthouse runs (the same setup hit it 2 in 40 before). `next/script` `beforeInteractive` was tried first: in the App Router it queues the script for the Next runtime (`self.__next_s`) instead of running it in `<head>`, so dark-mode readers would see the light theme flash. The boundaries are the second line of defence: a mismatch inside one re-renders that part, not the hero. Measured: the content streams inside them and is revealed inline during parsing, so observed paint (about 0.6 s), LCP (1.7 s) and CLS (0) are unchanged.
**Ábyrgðaraðili:** Bergur (eigandi verkefnisins); útfært í PR #32.
**Afturkallanlegt:** Já. Restoring `<head><script …/></head>` in `app/layout.tsx` and removing the `<Suspense>` wrappers is a small revert, with no data or URL changes. Keep the `<head>`-less layout unless React fixes singleton hydration across a yield.

### 2026-12-22: One ingest run per source through a lease, not an advisory lock
- **Ákvörðun:** A run claims its source by inserting an `ingest_runs` row with status `running`; a partial unique index (`ingest_runs_one_running_uq`) allows one such row per source. A second run of the same source gets "skipped: another run of this source is in progress". A claim older than 20 minutes is closed as failed with the error "Keyrslan stöðvaðist án niðurstöðu" before the next claim. Migration 0010 closes the four stale `running` rows the same way.
- **Ástæða:** The spec asked for `pg_try_advisory_lock`. Production uses the neon-http driver, where every query is its own session, so a session lock is released the moment the query returns and protects nothing. A unique index holds across sessions and drivers.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já. Drop the index and the claim in `runner.ts`.

### 2026-12-22: Each showing remembers which sources list it
- **Ákvörðun:** New table `occurrence_sources` (occurrence, source, last seen). A run lets go only of its own links to future showings it did not see, and a showing is cancelled only when no source lists it any more. Merging two events moves the links. Migration 0010 links every future showing to every source of its event, so the first run of each source after the release removes what it no longer lists.
- **Ástæða:** A merged event (tix.is and Grapevine) lost the other source's showings whenever one source ran, and a source that stopped listing an invented showing could not cancel it while another source's run kept it alive.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já. The table can be dropped; `run.ts` would go back to cancelling by event.

### 2026-12-22: All-day is a stored flag, and runs are day markers, not daily 20:00 showings
- **Ákvörðun:** `event_occurrences.all_day` is set only when the source gives a date with no time. A real 00:00 start shows "00:00". A run of days (an exhibition, a show running for weeks without published times) is stored as one all-day marker per day from today up to 30 days ahead, each carrying the run's last day, and is shown as "Stendur yfir til 17. jan." / "Runs until 17 Jan". `expandDaily`, which invented a 20:00 showing for every day of a run, is gone. If another source has timed showings for the same event, the run markers are cancelled. Backfill: 00:00 starts from the sources that write midnight for "no time" (Grapevine, Kópavogur, the regional tourism sites, HSÍ, KKÍ) become all-day. The content hash got a version so every event is rewritten once on the next run.
- **Ástæða:** Guessing all-day from 00:00 hid real midnight gigs, and expandDaily published 24 Útkall showings at 20:00 that the source never gave. A run shown as "Opið í dag" claimed opening days we do not know.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já. The column defaults to false, and the label is one i18n key.

### 2026-12-22: Ingest never writes an empty value over a stored one
- **Ákvörðun:** On an existing event, description, picture, link, prices, venue and organizer are written only when the source gives a value. On a showing, end, venue, prices, ticket link and on-sale time keep the stored value when the source sends none.
- **Ástæða:** A second source without a description wiped the first source's text on a merged event.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Outside links: https for the partner, http(s) for sources
- **Ákvörðun:** ARVO links (profile URL, API base) must be https in production. Links from sources and snapshots (ticket links, event pages, venue and organizer sites, picture credits, lodging sites) must parse and be http or https; anything else (javascript:, data:, malformed) is dropped in the data layer before rendering.
- **Ástæða:** The data holds about 50 working http links (one venue, 17 restaurants, 35 stays). Requiring https everywhere would remove real places; the danger is the scheme, not plain http.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já. `safeLinkHref` in `lib/safe-url.ts` is one function.

### 2026-12-22: Link checks are stored in the database
- **Ákvörðun:** The weekly booking and picture checks write each answer to `link_checks` and check the oldest first within the time they have, so the next run carries on. Requests time out after 8 s and a HEAD refused with 405 or 501 is asked again with `GET` and `Range: bytes=0-0`. A stored picture is dropped only when its source answers 404 or 410. The site does not read `link_checks` yet; the booking snapshot file is no longer rewritten.
- **Ástæða:** The deployed filesystem is read-only, so the old file write never happened, and the full list did not fit in one run. A timeout or a block (403, 429) does not mean a picture is gone.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Cron accepts only the Authorization header; CSP keeps inline scripts
- **Ákvörðun:** Cron routes read only `Authorization: Bearer`; `?secret=` is no longer accepted. The new Content-Security-Policy allows `'unsafe-inline'` scripts and styles, https images, OpenStreetMap tiles and nothing that frames the site.
- **Ástæða:** A secret in the query string ends up in access logs. The theme script and Next's streamed payloads are inline and have no nonce unless every page is dynamic, which would cost the speed work in round 32.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já. A nonce-based CSP can replace it later.

### 2026-12-22: Strengir í biðlara koma frá þjóninum
- **Ákvörðun:** `lib/locale.ts` geymir tungumálakóða, `localize()`, `switchLanguage()` og `fill()`; `lib/i18n.ts` endurútflytur þau. Biðlaraeiningar fá aðeins sína fáu strengi í gegnum `LangProvider` (`lib/client-strings.ts`), föll verða að sniðmátum með `{breytu}`.
- **Ástæða:** Öll orðabókin fór áður í JavaScript vafrans. Nú fer hún ekki úr þjóninum.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Vistaðir viðburðir sóttir aðeins með merkiköku
- **Ákvörðun:** `SavedProvider` sækir `/api/v1/saved/ids` aðeins ef kakan `midar_saved=1` er til. Hún verður til við fyrstu vistun; tæki sem eiga `midar_device` frá því fyrir breytinguna fá hana í gegnum proxy við næstu heimsókn.
- **Ástæða:** Flestir hafa aldrei vistað neitt, en hver síða sendi samt beiðni.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Myndabreiddir 320, 480, 640, 960 og 1600
- **Ákvörðun:** `STORE_WIDTHS` er nú 320, 480, 640, 960, 1600. Eldri myndir fá 320 og 640 með `pnpm ingest -- images-widths` (minnkað úr stærstu WebP-skránni, engin ný sókn), í sömu Blob-geymslu og `upload-local` (`BLOB_STORE_ID` og `VERCEL_OIDC_TOKEN` úr `.env.local`). Án þeirra neitar skipunin að skrifa myndir sem eru í Blob, og línum með `/media`-slóðum er sleppt. Myndir sem fylgja kóðanum fá sömu breiddir með `apps/events/scripts/add-committed-widths.mjs`: 480 px afrit veitingastaðamynda, 320/640 fyrir myndaskrá og staðarmyndir.
- **Ástæða:** 390 px sími tók 960 px skrá á forsíðu. Prófað á staðbundnu afriti: 1.733 skrár, um 24 MB.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já. Gömlu breiddirnar eru óbreyttar.

### 2026-12-22: Mynd staðar er ekki mynd viðburðar
- **Ákvörðun:** Mynd sem stendur á tveimur eða fleiri ólíkum verkum í sama lista er merkt sem mynd staðarins (`markSharedPictures`), og myndir með uppruna `venue`, `venue-og` eða `wikimedia` líka. Viðburðasíða sýnir aðeins eigin mynd viðburðar, annars hannað veggspjald. Unsplash-færslur í myndaskránni eru faldar.
- **Ástæða:** Sama og:image hússins stóð á öllum viðburðum þess og leit út eins og mynd viðburðarins.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Forsíðan í einni útgáfu
- **Ákvörðun:** Hver listi á forsíðunni er teiknaður einu sinni (breiða uppsetningin); falda mjóa útgáfan er farin. Einn rofi fyrir lista og kort. `content-visibility: auto` á neðri röðum var prófað og tekið út: óteiknuð hólf gáfu rangar staðsetningar og Lighthouse taldi hnappa þeirra ofan á hlekkjum í fæti (target-size).
- **Ástæða:** 14 spjöld voru tvisvar í DOM og myndir þeirra hlaðnar tvisvar.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: „Sýna fleiri“ á /vidburdir notar `?sida=`
- **Ákvörðun:** 24 spjöld fyrst. „Sýna fleiri“ er venjulegur hlekkur á `?sida=N` sem sýnir fyrstu N × 24 og hoppar að deginum þar sem nýju spjöldin byrja. Núverandi færibreyta `sida` er notuð í stað nýrrar `page`.
- **Ástæða:** Virkar án JavaScript, leitarvélar fylgja honum og gamlir hlekkir halda sér.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Spjöld og hlutföll
- **Ákvörðun:** Eitt spjald (`PlaceCard`) fyrir veitingastaði, gistingu, sali, hugmyndir og gjafabréf, allt spjaldið smellanlegt. Rautt aðeins fyrir aðalaðgerð á upplýsingasíðu; á spjöldum er bókun hlutlaus. Viðburðagrind er 4:3; 2:3 aðeins á bíósíðum. Titlar í röðum á forsíðu mega fara í tvær línur (line-clamp-2) svo raðir haldist jafnháar.
- **Ástæða:** Fimm ólík spjöld, rauður á hverju spjaldi og blönduð hlutföll í sömu grind.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Kort opnast úr stuttri stiku
- **Ákvörðun:** Í stað stórra „Sýna kort“-kassa kemur stika (min-h-14) með heimilisfangi og „Opna kort“ (OpenStreetMap í nýjum flipa). Listakort opnast úr sams konar stiku.
- **Ástæða:** Kassarnir tóku hálfan skjá á síma og hlóðu kortasafn sem fæstir nota.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Litir fyrir texta
- **Ákvörðun:** Ljóst: `--red-text #b32617`, `--ink-3 #5f574e`, `--ok #196934`. Dökkt: `--ink-3 #978f83`. Lítill rauður texti notar `--red-text`. Gulur uppistandslitur sem texti notar `--cat-uppistand-text` (#8f6400 í ljósu, óbreyttur í dökku). Virkur flokkahnappur tekur textalit úr `--on-cat`, sem fylgir bæði stýrikerfi og vali.
- **Ástæða:** Mælt: öll pör eru 5,2:1 eða meira á `--paper` og `--paper-2`; uppistand var 1,63:1 og virkur bíóhnappur 4,12:1 í dökku þema stýrikerfis.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Neðsta valmynd með fimm liðum
- **Ákvörðun:** „Staðir“ bætist við neðstu valmyndina. Á ensku stendur „Venues“, eins og í haus og fæti, ekki „Places“.
- **Ástæða:** Fimm liðir eru 78 px hver á 390 px skjá, vel yfir 48 px. Sama heiti á sama áfangastað alls staðar.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Leit á þjóni og „Áttirðu við“
- **Ákvörðun:** `/leit?q=` sýnir niðurstöður beint frá þjóninum. Ef ekkert finnst er stungið upp á nafni staðar, flokks eða komandi viðburðar með pg_trgm og unaccent (líkindi ≥ 0,35). Báðar viðbætur eru þegar í flutningum 0002 og 0004, svo enginn nýr flutningur.
- **Ástæða:** Leitarsíðan sýndi aldrei niðurstöður; innsláttarvillur enduðu á tómri síðu.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Persónuverndarsíða skrifuð úr kóðanum
- **Ákvörðun:** `/personuvernd` og `/en/privacy` lýsa aðeins því sem kóðinn gerir (kökurnar `midar_device` og `midar_saved`, `theme` í localStorage, netföng, talning, kortaflísar, Vercel Blob). Ábyrgðaraðili, hýsing og eyðing eftir afskráningu eru merkt ÓSTAÐFEST. Enginn kökuborði, því engar kökur eru til annars en virkni.
- **Ástæða:** Engin persónuverndarsíða var til, og ekkert má fullyrða sem ekki er staðfest.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: hsi.is óvirkt meðan robots.txt bannar /api/
- **Ákvörðun:** `hsi.is` fær `disabled` (nýr reitur á `Adapter`) og cron-raufin er tekin út. Millistykkið er áfram skráð svo merking og efnisregla gilda um leikina sem þegar eru í grunninum. `runAll` og `pnpm ingest -- all` sleppa því, `runSource` hafnar því áður en nokkur beiðni er send eða keyrsla skráð, og stjórnborðið sýnir „Óvirk“ án „Keyra núna“. Engu er aflýst; leikirnir hverfa þegar dagsetningin líður. Bréf til HSÍ um leyfi eða gagnastraum er í INGEST.md.
- **Ástæða:** robots.txt á hsi.is bannar nú `/api/`. Allar leyfðar síður (`/naestu-leikir`, `/tournament/<id>`, `/leikir-felaga`, forsíðan) eru tómar umgjarðir sem skriftur fylla úr `/api/`, og veftréð telur engar leikjasíður. Við förum ekki fram hjá robots.txt. Merkjaleiðin `/logo/team/<id>` er enn leyfð.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já, með skriflegu leyfi HSÍ eða eigin gagnastraumi þeirra (sjá INGEST.md).

### 2026-12-22: Græni hatturinn lesinn eftir eigindum og reyndur aftur
- **Ákvörðun:** Listinn er lesinn eftir heitum eiginda á hverju `<a class="events--item">` (óháð röð, gæsalöppum og línuskilum, afstæðir eða algildir tenglar, sýnileg dagsetning ef `data-date` vantar). Tómur listi er lesinn einu sinni enn eftir 15 s og villan segir þá stærð síðunnar, `<title>` og fjölda merkja. Prófun keyrir á sýni úr lifandi merkingunni.
- **Ástæða:** Keyrslan 22. des. fann enga tónleika þótt merkingin væri óbreytt: sami þáttari les alla 27 af síðunni, og síðan er kyrrstæð skrá sem vefurinn endurskrifar allt að mínútulega (`Last-Modified` 20:52, 20:59, 21:00). Líklegast var lesið meðan skráin var skrifuð.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: `pnpm ingest -- all` mistekst aðeins ef allt mistekst
- **Ákvörðun:** `all` endar á einni línu (`ingest all: 20 of 21 source(s) ok; failed: …; disabled: …`) og skilar 0 ef a.m.k. ein uppspretta tókst, 1 aðeins ef allar mistókust. Ein nefnd uppspretta skilar áfram 1 ef hún mistekst.
- **Ástæða:** Ein biluð uppspretta lét alla keyrsluna líta út fyrir að hafa mistekist.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Kvöldið þitt plans live in the URL
- **Ákvörðun:** Plan choices (`syning`, `byrjar`, `dagur`, `matur`, `eftir`) are query parameters on `/kvoldid-thitt/<slug>`. No plan row is stored.
- **Ástæða:** A shared link must show the same plan without an account or a database write.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Unknown opening hours stay on the plan, below verified hours
- **Ákvörðun:** A dinner or after candidate with unknown or unreadable hours is shown below candidates with verified hours and labelled `Opnunartími ÓSTAÐFEST` / `Opening hours UNCONFIRMED`. It is never labelled open. Hours that say closed exclude the candidate. The curated holiday table is empty until a municipality or venue source states the dates, so OSM hours are used as stored.
- **Ástæða:** Most booking places have no hours. Hiding them would empty most plans. Inventing holiday dates is not allowed.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Dinner sitting, buffer, and after-step length
- **Ákvörðun:** Dinner lasts 90 minutes and ends 15 minutes before the walk to the venue. The after step needs the place open for at least 45 minutes.
- **Ástæða:** The evening needs a fixed sitting and a short gap before the show, and a late stop that is actually open.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Event end fallback is 120 minutes
- **Ákvörðun:** When the source gives no end time and no film runtime, the plan uses start plus 120 minutes and labels it `Áætluð lok ÓSTAÐFEST` / `Estimated end UNCONFIRMED`.
- **Ástæða:** The after step needs an end time. A guessed end must stay marked.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: usage_counters with a daily keyed hash
- **Ákvörðun:** Plan opens, swaps, shares and calendar downloads are counted in `usage_counters`. Visitor is the same daily keyed hash as `event_signals`. No new cookie. Rows older than 400 days are deleted by the ingest cron. `subject` is stored as an empty string when absent, because a primary key cannot hold NULL. Totals are on `/admin/notkun`.
- **Ástæða:** The product needs first-party counts without a tracking cookie.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Places outside Iceland stay out of evening plans
- **Ákvörðun:** Dinner and after candidates must have coordinates inside latitude 63 to 67 and longitude -25 to -13.
- **Ástæða:** The booking snapshot includes places outside Iceland, including Copenhagen.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Usage counters fail quietly before the migration
- **Ákvörðun:** Production migrations are manual: `pnpm db:migrate` with `DATABASE_URL` set to the production database. The Vercel build does not run them. Until `0011_usage_counters` is applied, `POST /api/v1/usage` logs and returns 204, `/admin/notkun` shows an empty state, and the ingest cron skips the prune.
- **Ástæða:** A deploy can go live before the table exists. A missing counter table must not 500 a page or a cron.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Home listings are cached for five minutes
- **Ákvörðun:** The home page reads its event rails through `unstable_cache` for 300 seconds, keyed by language, filters and a five-minute clock bucket. A frozen `?nu=` clock skips the cache. Rail queries skip the unused count. The hero picture is preloaded from the document head with the same `srcset` and `sizes` as the card image. The body font stays preloaded; the display and date fonts still swap in, without a preload.
- **Ástæða:** Production home answered with `cache-control: no-store` and a cache miss on every request. Mobile Lighthouse LCP was about 3.6 s and performance under 95. The preview also requests the Vercel feedback script, which the site CSP blocks.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Plan page sits outside the sections loading boundary
- **Ákvörðun:** `/kvoldid-thitt/[slug]` lives under `app/[lang]/kvoldid-thitt`, not under `(sections)`, so an unknown slug answers 404. The listing-card button was left off; the event page and `/hugmyndir` carry the entry points. The plan-page booking button is `Panta borð` / `Book a table`, with the provider underneath.
- **Ástæða:** `(sections)/loading.tsx` made `notFound()` answer 200. Listing cards are already dense at 390 px. Booking a table has to be the obvious action on the plan.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: A default dinner or after step needs that place's own booking link
- **Ákvörðun:** A restaurant is the default dinner step only when its booking URL names that same place, either on the place's own site or as a Dineout or Noona slug that matches the name. A mismatched link, such as Pizzasmiðjan pointing at Dineout Bautinn, is left out. A place marked closed is left out. On 24.12.2026 the restaurant snapshot has 260 places, 76 with a booking URL, and 8 of those URLs do not name the place. Opening hours are never invented: `17:00+` is shown as `Opnar 17:00, lokun ÓSTAÐFEST`.
- **Ástæða:** A plan that sends someone to another restaurant's booking page is wrong, even when the stored link exists.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Default evening plans are cached, swap URLs are not crawled
- **Ákvörðun:** `/kvoldid-thitt/[slug]` and `/en/your-evening/[slug]` do not read the query string. They are force-static, revalidate every 300 seconds, and prerender upcoming event slugs. The language layout allows a slug that was not built yet to be generated on the first visit and then cached. An unknown language still answers 404. A request with `matur`, `eftir`, `syning`, `byrjar` or `dagur` is rewritten to a dynamic page so the shared URL still works. `robots.txt` disallows `/*?*matur=` and `/*?*eftir=`. A static English plan cannot read `x-midar-lang`, so the early theme script sets `<html lang="en">` from the path.
- **Ástæða:** Each plan view was a fresh function, and crawlers can mint endless swap URLs. Preview checks stay to a small sample.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Verð og bil á ensku og íslensku
- **Ákvörðun:** Ensk verð eru skrifuð `14,999 ISK`, `From 6,990 ISK` og `Tickets · 4,900 ISK` (talan með enskum þúsundaskilum), íslensk áfram `14.999 kr.`. Verðsíur: „3.000 til 8.000 kr.“ og „Under 3,000 ISK“, „3,000 to 8,000 ISK“, „Over 8,000 ISK“. Dagsetningabil sem kóðinn okkar setur saman eru „5. til 7. nóvember“ og „5 to 7 November“ (yfir mánaðamót „30. okt. til 2. nóv.“). Enginn kóði setur nú saman tímabil; opnunartímar voru þegar „11:00 til 23:00“. Texti sem kemur orðrétt frá heimild er óbreyttur.
- **Ástæða:** `ISK 14.999` á enskri síðu var íslensk tala með enskri einingu, og langt strik er ekki notað í okkar texta.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Nöfn haldast eins og heimildin skrifar þau
- **Ákvörðun:** Titlar viðburða og nöfn seljenda haldast nákvæmlega eins og heimildin skrifar þau, líka strik í þeim, því þau eru nöfn en ekki okkar texti. Okkar eigin aria-merki utan um þau („Vista {titill}“) bæta engu striki við. Ensk flokkanöfn eru „Stays“, „Food and drink“ og „Film“; íslenska heitið er „Matur og drykkur“.
- **Ástæða:** Ákvörðun sem þegar var tekin; skráð hér svo hún gleymist ekki.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Lýsingar fyrir leitarvélar aðeins úr okkar gögnum
- **Ákvörðun:** Meta-lýsing viðburðar er sett saman úr okkar skipulögðu gögnum (flokkur, dagur og tími, staður, bær, verð eins og það er birt, skipuleggjandi) og aldrei úr texta heimildar. Það sama gildir um kvikmyndir, staði, veitingastaði og gististaði. `lib/seo.ts` raðar heilum setningum upp að 155 stöfum og fyllir aldrei upp í með tilbúnum texta; stutt lýsing helst stutt þegar gögnin eru fá. Titlar fá stað og dag (`{Viðburður}, {staður}, {21. des.} · miðar`) eins langt og 60 stafir leyfa. Þegar heimild segir að ekki sé tekinn aðgangseyrir segjum við „Enginn aðgangseyrir (skv. skipuleggjanda)“ / „No admission charge (per organiser)“.
- **Ástæða:** Hrár texti heimildar er þeirra eign og bar orð sem við notum ekki („Ókeypis aðgangur“ á /vidburdir/thorlakstidir-887b43).
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Hátíðartexti okkar á báðum málum
- **Ákvörðun:** Lýsing Iceland Airwaves er okkar texti og er nú í `KNOWN_FESTIVALS` á íslensku og ensku („… þar sem yfirleitt er enginn aðgangseyrir“ / „… where there is usually no admission charge“). Enska síðan sýnir enska textann. Eldri útgáfa okkar sem enn er í gagnagrunninum er sýnd sem nýi textinn strax og skipt út í næstu keyrslu `ensureFestivals`. Texta sem stjórnandi skrifaði er aldrei skipt út; hann er sýndur eins og hann er og merktur `lang="is"`.
- **Ástæða:** Íslenskur texti okkar með orðinu „ókeypis“ birtist á /en/hatidir/iceland-airwaves-2026.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Raunveruleg 404 fyrir óþekktar slóðir
- **Ákvörðun:** `proxy.ts` athugar slóð á undan síðunni: viðburðir, staðir, hátíðir og kvikmyndir eftir mengi úr gagnagrunni (geymt í 5 mínútur og lesið aftur, mest á 30 sekúndna fresti, þegar slóð finnst ekki), sameiginleg plön með einni uppflettingu, veitingastaðir og gisting eftir skránum sem fylgja kóðanum. Óþekkt slóð er endurrituð á leið sem er ekki til og svarar 404. Gamlar flokkaslóðir (`/flokkar/tonlist`) svara 308 í proxy. Viðburðarslóð sem var sameinuð fyrir minna en mínútu fær áfram 308 frá síðunni. 410 fyrir fjarlægðar slóðir er ekki gert: við geymum ekki lista yfir eyddar slóðir.
- **Ástæða:** `(sections)/loading.tsx` byrjar streymi, svo `notFound()` og `permanentRedirect()` í síðunni komu of seint: 200 með `noindex` og canonical á forsíðu, og 200 með meta refresh í stað 308. `dynamicParams = false` breytti engu um það.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: /is er ekki afrit af vefnum
- **Ákvörðun:** `/is` og `/is/*` svara 308 á sömu slóð án forskeytis. Myndir sem Next býr til undir innra forskeytinu (`opengraph-image`, `twitter-image`, `icon`) eru áfram afgreiddar.
- **Ástæða:** `/is` svaraði 200 sem afrit af forsíðunni.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Vefkort, Open Graph og sjálfgefnir titlar á báðum málum
- **Ákvörðun:** Hver síða er tvisvar í `sitemap.xml`, á íslensku og ensku, og hvor færsla vísar á báðar með hreflang. Listasíður fá dagsetningu nýjustu breytingar á viðburði í stað „núna“. Án `DATABASE_URL` skilar vefkortið föstu slóðunum. Hver listasíða fær eigið `og:url`. Sjálfgefinn titill og lýsing eru á máli síðunnar, líka á ensku 404-síðunni („miðar · Every event in Iceland“). Ekkert vísar á `/dagatal` án skráarnafns, svo þar er áfram 404. JSON-LD: staðir eru `EventVenue`, myndaslóðir eru heilar slóðir og tímar enda á `+00:00`.
- **Ástæða:** Úttekt á leitarvélabestun (kafli 6).
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Hlekkir sem lofa ekki meiru en þeir gera
- **Ákvörðun:** „Bóka borð hjá Dineout/Noona“ verður „Skoða laus borð hjá Dineout/Noona“ / „Check table availability on Dineout/Noona“. Á /hugmyndir verður „Miðar á viðburðinn“ að „Skoða miða á {seljandi}“ / „View tickets on {seller}“; seljandinn er lesinn úr léni miðahlekksins (Tix, Sambíóin, Laugarásbíó, Bíó Paradís, Græni hatturinn) og annars er lénið sýnt. Án miðahlekks: „Skoða viðburðinn“.
- **Ástæða:** Síðan segir sjálf að borð sé ekki tekið frá hér.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-22: Nýir strengir og tungumál texta frá heimild
- **Ákvörðun:** Nýir strengir eru hjá síðunni sem notar þá, eins og síðurnar gera nú þegar; `i18n.ts` breyttist aðeins í verðsniði, verðsíum og `/deit`. Texti frá heimild fær `lang` eftir því á hvaða máli hann er skrifaður (`lib/text-lang.ts`: nær engir íslenskir stafir og algeng ensk orð þýða enska), ekki alltaf `lang="is"`.
- **Ástæða:** Önnur grein breytir `i18n.ts` á sama tíma; svona verður endurröðun lítil. Enskur texti frá The Reykjavík Grapevine var merktur íslenskur.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Staðir utan Íslands og engin fylling í titlum
- **Ákvörðun:** Staðir utan Íslands, flestir í Kaupmannahöfn, eru ekki á síðunni. Þeir hverfa af listum, úr leit, vefkorti, kvöldáætlunum og nálægum listum. Gömul slóð þeirra svarar 410 með noindex. Titill fær hvorki „á Íslandi“ né „á miðar“ til að lengja hann. Stuttur titill má vera undir 50 stöfum þegar staðreyndirnar eru stuttar.
- **Ástæða:** Prófun á PR #38. Danskir veitingastaðir fengu „á Íslandi“ í titilinn, og hundruð titla enduðu á „á miðar · miðar“.
- **Ábyrgðaraðili:** Bergur
- **Afturkallanlegt:** Já.

### 2026-12-24: Default plan day stays on today in Reykjavik
- **Ákvörðun:** The default evening plan uses the Atlantic/Reykjavik calendar day. If the run covers today and today's showing, or the untimed evening until 04:00 the next morning, has not passed, the plan, the heading, the swaps and the `.ics` use today. Otherwise they use the next day in the run. A cached default page revalidates every 300 seconds, and the browser moves a stale day to `?dagur=` for today when the run still covers it. An unconfirmed time starts with an empty 24-hour control, and the plan is not built around midnight.
- **Ástæða:** After 03:00 a run stored at midnight was treated as past, so 24 December plans opened on 25 December.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Link checks stay off the page render
- **Ákvörðun:** The booking cron checks websites and booking links with HEAD, then GET when HEAD fails, at most two requests at a time per host and 500 ms apart. The last two answers are stored. A website button is hidden after two failed checks. `Panta borð` is shown only while the latest booking check is healthy. A missing `link_checks` column hides nothing.
- **Ástæða:** Coocoo's Nest answered 404 and the Uppsala website did not answer. Checking during render would slow every plan page.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 24.12.2026: Lang strik í titlum og lýsingum verða bandstrik við birtingu
- **Ákvörðun:** Við birtingu verður biluðu en- eða em-striki breytt í biluð bandstrik, og óbiluðu striki í bandstrik, í titlum, lýsingum og meta. Geymd gögn haldast óbreytt.
- **Ástæða:** Heimildir birta löng strik, til dæmis „BEILI LIU – BREATHING WATER“, og síðan á ekki að sýna þau.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** já

### 24.12.2026: Myndir viðburða sækjast í litlum cron-lotum
- **Ákvörðun:** Framleiðsla sækir mynd hvers viðburðar sjálf. `GET /api/cron/images` er varið með `CRON_SECRET` og keyrir á 30 mínútna fresti. Hver keyrsla reynir 20 viðburði, virðir `robots.txt`, heldur mest tveimur beiðnum í gangi á hvern host og 500 ms á milli. Merki, staðarmyndir og myndir sem margir ólíkir titlar deila eru hafnað. Framvinda er geymd svo næsta keyrsla heldur áfram. Þegar allir hafa verið reyndir hættir leiðin að kalla á hosta, og vikuleg endurnýjun tekur við. Forskoðun skrifar ekki, því hún deilir gagnagrunni framleiðslu.
- **Ástæða:** Eftir-þekjan var aðeins til staðbundið, og Bergur á ekki að þurfa að keyra skriftu á fartölvu. Framleiðsla og forskoðun deila `DATABASE_URL`, og Blob-skilríki eru þegar umhverfisbreytur á Vercel.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** já

### 2026-12-24: Titlar, ensk vikudagaheiti og gömlu flokkaslóðirnar
- **Ákvörðun:** Listasíður fá lýsandi titil, 50 til 60 stafi með „ · miðar“. Titill viðburðar, staðar, veitingastaðar og gistingar tekur með stað, bæ og dag þegar þau gögn eru til, og er styttur við orð ef hann fer yfir 60. „Ísland“ bætist aðeins við þegar titillinn er enn undir 50 og orðið kemst fyrir. Vikuleg dagskrá á ensku er „Weekly, Tue at 13:00“. „2 staðsetningar“ er fjöldi, ekki gata og bær, og á ensku „2 locations“. Úrslit eru „3 : 8“ með aðgengilegu merki „Fjölnir 3, Valur 8“. `/flokkar/bio`, `/en/categories/music` og `/en/flokkar/tonlist` svara 308 á núverandi síðu í einu stökki. `/matur-og-drykkur` er einu sinni í vefkortinu.
- **Ástæða:** Prófun á eftir sameiningu á PR #36.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 24.12.2026: Panta borð á korti fer á bókunarsíðu þjónustuveitu
- **Ákvörðun:** „Panta borð“ / „Book a table“ á veitingakorti fer beint á bókunarsíðu þjónustuveitunnar í nýjum flipa með rel noopener. Nafn staðarins og myndin opna veitingasíðu miðar. Nafn þjónustuveitunnar stendur í smátexta undir hnappnum, „hjá Dineout“ / „via Dineout“. Orðalagið er „Panta borð“ alls staðar, ekki „Bóka borð“ eða „Skoða laus borð hjá Dineout“. Án bókunarhlekkjar er aðalaðgerðin „Hringja“ ef símanúmer er til, annars „Vefsíða“, annars enginn rauður hnappur.
- **Ástæða:** Eigandi vill að borðapöntun sé augljós og að kortið sjálft sé leiðin á síðu staðarins á miðar.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 24.12.2026: /hugmyndir fellur á helgina og tóm staða býður tvær leiðir
- **Ákvörðun:** Þegar ekkert par passar í kvöld fellur /hugmyndir sjálfkrafa á helgina og segir það í línu efst. Tóma staðan býður alltaf tvær leiðir áfram: annan dag og aðra tegund.
- **Ástæða:** Hnappurinn „Panta borð“ og síðan „Hugmyndir fyrir kvöldið“ mega ekki enda á tómri síðu án leiðar áfram.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 24.12.2026: Föst bókunarstika á veitingasíðu í 390 px
- **Ákvörðun:** Stikan er sýnileg frá byrjun, nefnir staðinn, situr ofan á neðri valmynd og hylur ekki efni. Neðst er bil sem nemur hæð hennar svo „Aðrir staðir nálægt“ og fóturinn haldist aðgengileg. Í skjálestraröð kemur stikan á eftir aðalefninu.
- **Ástæða:** Notandi þarf að sjá hvaða stað er verið að panta, og efni má ekki hverfa undir stikunni.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 24.12.2026: Flokkaborði, ekki aukatengill í haus
- **Ákvörðun:** „Matur og drykkur“ bætist ekki í hausinn. Flokkaborðinn sker ekki flokka af: hann skrunar, sýnir dofnun við brún og full heiti, án þriggja punkta.
- **Ástæða:** Flokkarnir eru þegar í borðanum. Vandinn var að þeir sáust ekki allir og vísbending um skrun vantaði.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 24.12.2026: Staður með fleiri en eina staðsetningu
- **Ákvörðun:** Á stað eins og 2Guys opnar bókunarhnappurinn fyrst lítinn staðsetningaval, sem síðan vísar út. Tvítekinn textinn „2 staðsetningar“ er fjarlægður. Einstök heimilisföng eru ekki búin til þegar þau eru ekki í gögnunum.
- **Ástæða:** Notandi á ekki að panta án þess að sjá að staðurinn hefur fleiri en eina staðsetningu. Gögnin geyma eina sameiginlega bókunarsíðu og telja staðsetningarnar, ekki hvert heimilisfang.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 24.12.2026: Plankort hefur eina aðgerð
- **Ákvörðun:** Plankort hefur eina aðgerð sem opnar planið. Myndreitur sem lítur út eins og biluð mynd er ekki notaður: annaðhvort raunveruleg mynd eða prentaða varamyndin.
- **Ástæða:** Tvískipt mynd með veggspjaldi á öðrum helmingi leit út eins og villa, og tvær aðgerðir á kortinu kepptu við að opna planið.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 24.12.2026: Hliðarborð fyrir bókun í 820 og 1440 px
- **Ákvörðun:** Veitingasíður í 820 og 1440 px fá hliðarborðið úr hönnunarforskriftinni, með fyrirsögn, rauðum bókunarhnappi og staðreyndum sem styðja ákvörðun.
- **Ástæða:** Á breiðum skjá var bókunarhnappurinn lítill og án samhengis.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 24.12.2026: Dagsetning án tíma sýnir Tími ÓSTAÐFEST
- **Ákvörðun:** Þegar heimild gefur aðeins dagsetningu og 00:00 er staðgengill, er sýnt „Tími ÓSTAÐFEST“ (enska „Time TBC“) í stað 00:00 og atriðið raðast síðast þann dag. 00:00 helst aðeins þegar heimildin segir miðnætti berum orðum.
- **Ástæða:** 00:00 án tíma í heimild lítur út eins og leikur á miðnætti. Fjórir leikir á /ithrottir voru skráðir með all_day og engum tíma.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 24.12.2026: Staðsetningaval aðeins þegar hver staðsetning hefur eigin bókunarslóð
- **Ákvörðun:** Þegar allar staðsetningar deila einni bókunarslóð og hvert heimilisfang er ekki skráð, opnar „Panta borð“ bókunarsíðuna beint. Fjöldi staðsetninga stendur einu sinni sem venjulegur texti við heimilisfangið. Staðsetningaval helst aðeins fyrir staði sem hafa aðskilda bókunarslóð fyrir hverja staðsetningu.
- **Ástæða:** Valgluggi sem endar á sömu slóð bætir við skrefi sem breytir engu. Eigandi ákvað þetta 24.12.2026.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Veðurspá frá xmlweather.vedur.is, NOAA aðeins sem varaleið
- **Ákvörðun:** Spáin kemur úr XML-þjónustu Veðurstofu Íslands (`xmlweather.vedur.is`, tegund `forec` og norðurljós `aurora`). NOAA SWPC Kp er aðeins notuð þegar norðurljósastraumurinn bregst eða `activity_forecast` er tóm, og þá stendur „Byggt á Kp-spá NOAA“. Sótt er á þjóni með `revalidate: 3600`, ekki fyrir hvern gest. Bær án staðfests stöðvarnúmers fær enga spá.
- **Ástæða:** Þjónustan er án lykils og skilmálar leyfa notkun með tilvísun. Gestir eiga ekki að kalla á vedur.is.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Norðurljós í kvöld aðeins við virkni 4 og skýjahulu 40%
- **Ákvörðun:** Borðinn „Norðurljós í kvöld“ sést aðeins þegar virkni er 4 eða hærri á kvarðanum 0 til 9, miðgildi skýjahulu frá myrkri til 01:00 er 40% eða lægra, og engin blaut klukkustund er í þeim glugga. Ef tunglaldur er 12 til 18 og tungl sest ekki, sést borðinn samt með línu um bjart tungl.
- **Ástæða:** Veðurstofan kallar 2 lága virkni og 3 miðlungs, svo 4 og upp er yfir miðlungs. Ský og úrkoma fela ljósin.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Veðurskap fyrir kvöldið
- **Ákvörðun:** Blautt er úrkoma 0,5 mm eða meira, eða veðurtexti með rigningu, slyddu, snjókomu, súld, skúrum eða éli. Stormur er vindur 15 m/s eða meira. Bjart er miðgildi skýjahulu 30% eða lægra og hámarksvindur undir 10 m/s. Annars er skapið hlutlaust og röðunin óbreytt.
- **Ástæða:** Kvöldval á að fylgja spánni án þess að fullyrða að viðburður falli niður.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Birta dagsins reiknuð á staðnum
- **Ákvörðun:** Sólarupprás og sólarlag eru reiknuð með NOAA-jöfnum. Valinn bær notar sín hnit. Valið svæði notar viðmiðunarbæ: Vestfirðir Ísafjörð, Norðurland Akureyri, Austurland Egilsstaði, Suðurland Selfoss, Vesturland Borgarnes, Reykjanes Reykjanesbæ, Höfuðborgarsvæðið Reykjavík. Línan nefnir bæinn, til dæmis „Birta í dag (Ísafjörður)“. Hún sést frá 1. október til 31. mars. Á 24.12.2026 gaf straumurinn 11:22 og 15:33 fyrir Reykjavík, og formúlan má víkja um mest 3 mínútur.
- **Ástæða:** Vetrargestir þurfa birtutíma án aukaþjónustu, og tíminn á að fylgja svæðinu sem þeir völdu.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Sjö dimmir staðir við Reykjavík
- **Ákvörðun:** Grótta, Búrfellsgjá, Rauðhólar, Úlfarsfell, Straumsvík, Elliðaárdalur og Kleifarvatn eru nöfn af síðu Visit Reykjavík. Hnit og OSM-auðkenni eru úr OpenStreetMap. Lýsingar og myndir Visit Reykjavík eru ekki afritaðar.
- **Ástæða:** Norðurljósaborðinn þarf staðreyndir um staði, ekki ritstjórnartexta.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Titill á breyttu kvöldplani
- **Ákvörðun:** Slóðir með `?dagur=`, `?byrjar=` eða `?syning=` fá sama titil og sjálfgefna planið, með „ · miðar“ einu sinni.
- **Ástæða:** Endurritun á `/breyting` setti sjálfgefinn titil vefsins, svo titillinn varð „miðar · Allir viðburðir á Íslandi · miðar“.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Migrations run on build, additive only
- **Ákvörðun:** Migrations run on build, additive only. `vercel-build` keyrir drizzle migrator á undan `next build` þegar `DATABASE_URL` er sett. Journal sleppir þegar keyrðum skrám. Advisory lock kemur í veg fyrir að preview og production keyri sömu migration samtímis. Guard fellir `DROP`, `TRUNCATE`, `RENAME`, `ALTER ... TYPE` og `DROP DEFAULT` nema skráin endi á `_destructive.sql`. `0011_usage_counters` og `0012_link_check_prev` eru additive og idempotent.
- **Ástæða:** Production og preview deila einu `DATABASE_URL`, og 0011 og 0012 höfðu ekki verið keyrðar handvirkt.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Síðasti séns window is 7 days
- **Ákvörðun:** `/sidasti-sens` and `/en/last-chance` list exhibitions, final showings and films whose end falls from today through today plus 7 days, inclusive, in Atlantic/Reykjavik. Day 8 is out. A missing `range_end` keeps an exhibition off the list.
- **Ástæða:** A week is long enough to act and short enough that the list stays a last chance, not a general programme.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Næstum uppselt only when a source states it
- **Ákvörðun:** "Næstum uppselt" / "Almost sold out" appears only when a source field or text states it, for example "fáir miðar eftir" or "almost sold out". Sold out, popularity and saves are not used as a stand-in. No current source states it, so the rule is ready and the list stays empty under that reason.
- **Ástæða:** Inferring scarcity would invent a fact the ticket seller did not publish.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Film last week only when cinema data reaches past the last showing
- **Ákvörðun:** A film is in its last week only when its latest listed showing is within 7 days and every cinema that lists it has schedule data at least 7 days beyond that showing. If the horizon check cannot be met, the film is left out.
- **Ástæða:** Cinema adapters read 14 days ahead. A missing later showing is only real when the cinema schedule itself reaches further.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.

### 2026-12-24: Sold out items are not listed as last chance
- **Ákvörðun:** An event or film whose remaining showings are sold out stays off Síðasti séns. Sold out cards keep the existing Uppselt ribbon on the rest of the site.
- **Ástæða:** Last chance is for something a visitor can still attend. Sold out is a different state.
- **Ábyrgðaraðili:** Marketplace for everything
- **Afturkallanlegt:** Já.
