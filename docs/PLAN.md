# Plan

Current state, brand, information architecture, listing model and a four-week roadmap. Written 21 December 2026 against the live preview at https://midar-taupe.vercel.app and this repository.

## Current state

miðar is a Next.js 16 events site on Vercel, backed by Neon Postgres. Icelandic is at the root, English under `/en`. The live preview showed 598 upcoming events on 21 December 2026.

What already works:

- Home rails for tonight, the weekend, cinema, ongoing shows, new on sale and kids.
- Programme pages with day groups, pill filters, a filter sheet and a map view.
- Category pages for music, theatre, cinema, sport, comedy, kids, exhibitions, nightlife, food events, courses and festivals.
- Event, venue, festival and saved-plan pages, JSON-LD, sitemap and iCal.
- Ingest from twenty-one sources, with robots.txt honoured and facts-only rules for editorial sites.
- Anonymous saves. No visitor accounts.

What is missing against the product target:

- The home page is a stack of rails, not a single Í dag / Í kvöld / Um helgina listing with filters.
- Eating out, stays, activities and meeting rooms have no verified listings.
- There is no booking backend. Ticket links go out to the original seller.
- There is no AI concierge.
- ARVO has no published public API or MCP endpoint (see `docs/SOURCES.md`).

Broken or weak listings seen on the live preview on 21 December 2026:

- Several cards show "Frá 0 kr." where the price is unknown or badly parsed (Þjóðleikhúsið titles such as Jólin á suðupunkti and Hetjur hafsins).
- "Þegar Trölli stal jólunum!" was still in Í gangi núna with "til 12. des." after that date.
- Cinema rails repeat the same showtime more than once on some Sambíóin cards.
- Many library and gallery items have no picture and no price, which is honest, but they crowd a date-sorted tonight list.

## Brand

Name: **miðar**.

Why: the site is already live under that name, the word is short and Icelandic, and a rename is a domain decision for later. The name covers tickets today and can carry a wider "what's on" promise without borrowing a partner brand.

Logo direction: wordmark only. Lowercase `miðar` in Archivo, with a full stop in the brand red. No icon lockup.

Colour:

| Role | Value |
|---|---|
| Paper | `#f4efe6` |
| Ink | `#16130f` |
| Secondary ink | `#55504a` |
| Brand red | `#d8321f` |
| Free / open | `#1f7a3e` |

Category inks stay as defined in `DESIGN.md`. The interface does not use a partner palette.

Type: Archivo for titles, Instrument Sans for text, Instrument Serif italic for dates and times. All three already ship with `latin-ext` for ð, þ, æ and ö.

Voice: Icelandic first, plain English on `/en`. No em dash in copy. Counts are real.

## Target structure

Existing URLs stay. New sections get new paths. If a path ever moves, the old one redirects.

| Path | Purpose |
|---|---|
| `/` | Í dag, with Í kvöld and Um helgina, filters, map and search |
| `/vidburdir` | Full programme |
| `/tonlist`, `/leikhus`, `/bio`, `/ithrottir` | Existing verticals |
| `/matur-og-drykkur` | Food events now; restaurants when a permitted source exists |
| `/vidburdir` and category pages | Concerts, theatre, events, activities |
| `/stadir` | Venues |
| `/gisting` | Stays, later, only with real availability |
| `/salir` | Meeting rooms and halls, later, only with a permitted partner feed |
| `/gjafabref` | Gift cards, later |
| `/leit` | Search |
| `/en/...` | The same paths in English |

Home filters that work today: type, area, price, time window, for kids, accessible, free. Indoor or outdoor waits for source data. Map view uses stored coordinates.

## Listing model

A public listing is one card with a name, time or opening line, place, price from when the source states it, availability when the source states it, and one action.

```
Listing
  id, slug, title, titleEn
  kind: event | film | match | exhibition | programme | restaurant | stay | room
  starts / range
  venue: name, address, postal code, city, region, lat, lng
  priceMin, priceMax, isFree, currency ISK
  availability: unknown | available | few | sold_out
  action: { label, href, kind: tickets | book | enquire | info }
  source: { partner, externalId, url, fetchedAt }
  picture: stored copy, or a generated poster
```

Partner abstraction:

- `ListingSource` reads one partner and yields normalised listings.
- `BookingPartner` adds availability, hold and confirm. It is unused until a documented API exists.
- ARVO is the first booking partner, behind `ARVO_API_BASE` and `ARVO_API_KEY`. The adapter returns nothing while those are unset or while no public endpoint is documented.
- External sellers stay link-out sources: name, time, place, our own short line, and a link to buy on the original site.

Events already in the database map onto this model. Restaurant, stay and room kinds are reserved and unpublished until a source is verified.

## Four-week roadmap

Week 1. Í dag home with real event listings, the time switch, working filters, map and phrase search. Source survey. Partner adapter stub. This pull request.

Week 2. Fix price "from 0", stale ongoing ranges and duplicate showtimes. Add a facts-only Dineout or restaurant adapter only if a permitted public listing can be read. Category pages for Út að borða once real rows exist.

Week 3. Booking partner integration if Bergur obtains ARVO API access: search, availability, holds, tickets, rooms and venue inquiries, through the public API only. Email or SMS confirmation, no visitor login.

Week 4. Stays and meeting rooms if a permitted source exists. Gift cards. First concierge that plans from real listings and hands booking to the partner. English copy pass and accessibility check at 390 px.

## What Bergur still needs to do

- Merge to main, when a pull request is ready.
- Connect a domain, if miðar should leave the Vercel preview host.
- Request ARVO API or MCP access, and add `ARVO_API_KEY` (and the documented base URL) in Vercel. No key is stored in the repo.
- KKÍ fixtures still need the federation key already described in `INGEST.md`.
