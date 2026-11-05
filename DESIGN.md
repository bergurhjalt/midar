# Design: „Plakat“

miðar is a living wall of Icelandic event posters. Every card is a poster pinned to warm paper; the type is big and sure of itself; colour comes from the category system, not from decoration; real imagery leads. This document is the contract the site is built against. Everything in `apps/events` reads from the tokens defined here (`src/app/globals.css`), and no page may introduce a font, colour or radius that is not listed below.

Not this: dark-card grids, Bricolage Grotesque, Inter, soft drop shadows, icon-on-gradient fallbacks, generic 4:3 thumbnails for everything.

## 1. Type

Three families, all from Google Fonts through `next/font` with `latin` and `latin-ext` subsets (ð, þ, æ, ö), `display: swap`.

| Role | Family | Settings | Used for |
|---|---|---|---|
| Display | **Archivo** (variable: `wdth` 62–125, `wght` 100–900) | wght 800, wdth 118, tracking −0.03em, uppercase for the biggest sizes | Page titles, section titles, poster titles, day headers, scores |
| Display, narrow | Archivo | wght 700, wdth 100, tracking −0.02em | Card titles, event title on the event page, chips with a title |
| Text | **Instrument Sans** (variable: `wght` 400–700, `wdth` 75–100) | wght 400/500/600 | Body, labels, buttons, filters, metadata |
| Accent | **Instrument Serif** italic | 400 italic | Dates and times („fös. 7. nóv. kl. 20:00“), eyebrows, the one emphasised word in a title („Hvað er að gerast *í kvöld*“), prices on posters |

CSS variables: `--ff-display`, `--ff-text`, `--ff-serif`. Tailwind: `font-display`, `font-sans`, `font-serif`. Width is set with `font-stretch` (118% for „plakat“ display, 100% otherwise); Tailwind utility `.plakat` sets weight 800, stretch 118%, tracking, uppercase.

### Scale

Rem, 4px grid for spacing. One fluid step for hero and page titles.

| Token | Size | Line height | Family |
|---|---|---|---|
| `text-xs` | 12 | 16 | Text |
| `text-sm` | 14 | 20 | Text |
| `text-base` | 16 | 24 | Text |
| `text-lg` | 18 | 28 | Text / Serif 20 |
| `text-xl` | 22 | 28 | Display narrow (card title) |
| `text-2xl` | 28 | 32 | Display (section title mobile) |
| `text-3xl` | 36 | 40 | Display (section title desktop, day header) |
| `text-4xl` | 48 | 48 | Display plakat (page title mobile) |
| `text-5xl` | 64 | 60 | Display plakat (page title desktop) |
| `text-hero` | clamp(44px, 8.5vw, 112px) | 0.92 | Display plakat (home) |

Card titles clamp at 3 lines, poster titles typeset in the generated fallback at 4 lines.

## 2. Colour

Light first: paper, not white. A true dark mode (charcoal paper, same inks inverted), chosen by `data-theme` or the OS.

### Paper and ink

| Token | Light | Dark | Role |
|---|---|---|---|
| `--paper` | `#f4efe6` | `#121110` | Page background |
| `--paper-2` | `#ebe4d7` | `#1b1917` | Cards, sheets, inputs |
| `--paper-3` | `#e0d7c6` | `#26231f` | Hover, pressed, skeletons |
| `--line` | `rgb(22 19 15 / 0.14)` | `rgb(241 235 224 / 0.14)` | Hairlines, card edges |
| `--ink` | `#16130f` | `#f1ebe0` | Text, solid buttons |
| `--ink-2` | `#55504a` | `#b5ac9f` | Secondary text |
| `--ink-3` | `#857d72` | `#8a8276` | Tertiary text, placeholders |
| `--red` | `#d8321f` | `#ff6b4f` | The one brand accent: logo dot, live states, primary button |
| `--red-ink` | `#ffffff` | `#1a0905` | Text on red |
| `--ok` | `#1f7a3e` | `#6fd197` | Free, open now |

Backgrounds are always `--paper`; cards sit on `--paper-2` only when they are not posters (text cards, sheets). Posters sit directly on the paper with a hairline and a hard offset shadow (see Motion).

### Category inks

Twelve categories, one ink each. Used with confidence: the band on top of a poster card, the category bar icon and underline, the day-header rule on a category page, the generated poster background, the pill of the active filter. Each has a `-soft` (for light-mode tints) and `-ink` (text on the colour) partner, defined in CSS as `--cat-<slug>`, `--cat-<slug>-soft`, `--cat-<slug>-ink`.

| Slug | Ink | On it | Icon (lucide) |
|---|---|---|---|
| `tonlist` | `#e8472b` | white | `Music` |
| `leikhus` | `#7d3fc9` | white | `Drama` |
| `kvikmyndir` | `#243a9e` | white | `Film` |
| `ithrottir` | `#1f8a4c` | white | `Trophy` |
| `uppistand` | `#f0b429` | ink | `Laugh` |
| `fjolskyldan` | `#2f9df2` | white | `Smile` |
| `syningar` | `#139a8c` | white | `Palette` |
| `naeturlif` | `#d43692` | white | `Disc3` |
| `matur-og-drykkur` | `#e0732a` | white | `UtensilsCrossed` |
| `namskeid` | `#4a5fe3` | white | `BookOpen` |
| `hatidir` | `#ff4f7a` | white | `PartyPopper` |
| `truarlegt` | `#b8932f` | ink | `Church` |

In dark mode the inks are lifted ~8% in lightness (set in the same variable block) so they hold against charcoal.

### Dominant colour

Every stored image carries its dominant colour (`images.dominant`). Cards paint that colour behind the image box before it loads, so posters never flash white and the wall reads as colour even on a slow connection.

## 3. Texture

A single fixed, pointer-transparent layer (`body::before`) with an SVG `feTurbulence` grain, opacity 0.07 in light and 0.09 in dark, blended `multiply` / `soft-light`. Posters add a faint diagonal print-screen pattern (`.print`) at 4% in the generated fallback only. No gradients on the page background, no blur-glass except the sticky header (`backdrop-filter: blur(10px)` over the paper).

## 4. Shape and surface

| Token | Value | Use |
|---|---|---|
| `--r-xs` | 4px | Tags, score boxes |
| `--r-sm` | 8px | Posters, inputs, chips |
| `--r-md` | 12px | Text cards, sheets, map frames |
| `--r-lg` | 20px | Bottom sheet, hero image on the event page |
| `--shadow-pin` | `4px 4px 0 0 var(--line)` | Resting poster: hard, offset, like paper on paper |
| `--shadow-lift` | `8px 10px 0 0 var(--line)` | Hovered poster |

No soft shadows anywhere. Dividers are 1px `--line`. Buttons are rectangles with `--r-sm`, not pills, except the circular icon buttons (save, theme).

## 5. Layout

- Container 1200px, gutters 16px (mobile) / 24px (≥640) / 32px (≥1024).
- **Header** (sticky): wordmark, search, language, theme. 56px.
- **Category bar** (sticky under the header, always visible, scrolls horizontally on mobile with edge fades): Allt · Tónlist · Leikhús · Bíó · Íþróttir · Uppistand · Fyrir börn · Sýningar · Næturlíf · Matur og drykkur · Námskeið · Hátíðir. Each item is icon + label, underlined in its category ink when active. Each item is a page, not a filter: `/`, `/tonlist`, `/leikhus`, `/bio`, `/ithrottir`, `/uppistand`, `/fyrir-born`, `/syningar`, `/naeturlif`, `/matur-og-drykkur`, `/namskeid`, `/hatidir`.
- **Date strip**: the primary time control on every listing: „Í kvöld“, „Um helgina“, then the next 14 days as `weekday / day` tiles. One row, horizontal scroll, the active tile in ink.
- **Pill filters** under the date strip: Verð · Svæði · Ókeypis · Fyrir börn · Aldur · Aðgengi, plus „Síur“ that opens a bottom sheet (mobile) / popover (desktop) with every control. Filters are in the URL and work without JavaScript.
- **Listing**: grouped by day. Day headers are sticky, `text-3xl` display, with the weekday in serif italic and a rule in the category ink. Inside a day, cards are sorted by importance.
- **„Í gangi núna“**: long-running exhibitions and recurring programmes never fill the day groups. They live in their own rail on the home page and the category page, and in their own section at the end of a day-grouped list („Einnig í gangi“).
- Grid: 2 columns on mobile for posters and films, 1 column for match and exhibition cards; 3 at ≥768, 4 at ≥1024 (films 5 at ≥1280).
- Bottom navigation on mobile: Heim · Dagskrá · Leita · Vistað.

## 6. Card variants

No generic card. The variant is chosen from `events.kind`.

**Poster card** (`kind = event`: concerts, theatre, comedy, talks, everything else). 3:4 image on top with a 6px band in the category ink and the category label inside the band; below, on paper: date in serif italic, title (display narrow, 3 lines), venue · town, price. Save button is a circle in the top-right corner of the poster. A sold-out poster gets a diagonal „Uppselt“ ribbon.

**Film card** (`kind = film`). 2:3 poster, age rating box (`Leyfð`, `12`, `16`) in the corner, title, then **showtime chips**: the times of the selected day (or today) as small rectangles, grouped per cinema when the card is for a film rather than one cinema; „+3“ when there are more. Icelandic dubbing and subtitle language as text tags.

**Match card** (`kind = match`). Landscape. Competition as eyebrow, both crests at 56px with names under them, kick-off time large in display type in the middle (or the score when played), venue below, ticket link as a small button. No photo.

**Exhibition card** (`kind = exhibition` or `programme`). 4:3 landscape image, title, venue, and the range line: „Opið í dag · til 14. des.“ or „Opnar 21. nóv.“; a weekly programme says „Vikulega, mið. kl. 17:00“. Never a clock time for an all-day item.

**Generated poster** (no image at all, after every real source failed). A real poster, not an icon: the category ink as background with the print pattern, the title typeset in Archivo plakat over four lines with automatic size, the venue and date in serif italic at the bottom, the category word rotated along the left edge. Pure CSS and HTML, no request.

## 7. Motion

| Token | Value |
|---|---|
| `--ease` | `cubic-bezier(.2, .8, .2, 1)` |
| `--t-fast` | 150ms (colour, opacity) |
| `--t-base` | 250ms (lift, slide) |
| `--t-slow` | 400ms (sheet, image fade-in) |

Rules:
- A poster lifts on hover: `translate(-2px, -3px) rotate(-0.6deg)` with `--shadow-lift`. Only on `(hover: hover)` devices.
- Images fade in from the dominant colour over `--t-slow`.
- Chips and date tiles switch with `--t-fast` colour only.
- The filter sheet slides up over `--t-slow`; the backdrop fades.
- The category bar's active underline slides between items (`view-transition-name` where supported, plain swap otherwise).
- Save: the heart scales 1 → 1.25 → 1 over 250ms and fills in red. Everything else is instant.
- `prefers-reduced-motion: reduce` sets every duration to 0.

## 8. Accessibility

Contrast on paper is at least 4.5:1 for text and 3:1 for category inks on their own fills. Every icon-only control has a label. Cards are one link (the title) stretched over the card; secondary links inside (venue, ticket) are real links layered above. Sticky day headers use `scroll-margin-top`. Focus rings are 2px `--ink` offset 2px, never removed.

## 9. Icons

Lucide, stroke 1.75, 20px in chrome and 16px inline. Category icons as in the table above.

## 10. Writing

Icelandic first, English under `/en`. Sentence case. Dates in the short Icelandic form („fös. 7. nóv.“), times as „kl. 20:00“. Counts are real: „312 viðburðir“, never „fleiri en 24“.
