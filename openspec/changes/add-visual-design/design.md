## Context

About 107 `.tsx` files carry Tailwind classes, mostly the same few strings; `src/components/admin/styles.ts` already holds
shared ones for the dashboard and admin. `globals.css` has two colours and sets Arial over the loaded Geist font. There is
no component library and none is needed.

Most companies will have no photo at launch, because theirs may not be copied (docs/02 §2.2).

## Goals / Non-Goals

**Goals:** the chosen screens, with the existing behaviour, tests and addresses; each task group can be deployed alone.

**Non-Goals:** new features (season prices, channel statistics, CSV export, drag to block), a logo beyond the word
TubDays, a dark theme, a redesign of `/admin` (it only inherits the new colours and font), Russian and English.

## Decisions

- **Tokens in `globals.css` (`@theme`)**, used by name (`bg-primary`, `text-muted`), not raw `zinc-*`:

  | Token | Value | Use |
  |---|---|---|
  | `ink` | `#0F2B3D` | text, map price labels |
  | `muted` | `#435A69` | secondary text |
  | `primary` | `#0A6C9C` | main button, chosen day |
  | `link` | `#0A5F8A` | links, brand |
  | `tint` | `#EAF5FB` | illustration ground, chosen option |
  | `line` / `control` | `#C4D2DC` / `#7B909F` | card borders / field borders (3:1, darker than in the mockups) |
  | `free` | `#DDF1E8`, text `#0B6B47` | free days, confirmed |
  | `warn` | `#9A3B00` | deadlines |

  A test computes the contrast of each text pair, so a later colour change cannot break it unnoticed.
- **Inter through `next/font`**, subsets `latin` and `latin-ext` (š, ž). It is served from our own origin.
- **Small components in `src/components/ui/`:** `Button`, `Field`, `Card`, `OptionCard`, `Notice`, `PriceLines`, `BottomBar`.
  No library: seven small files are less than a dependency and its theme. `admin/styles.ts` points at the same tokens.
- **Light only.** Two themes double the checks of every screen, map and illustration, for a site people open a few times. The
  `dark:` classes are removed and `color-scheme: light` is set.
- **Illustrations** are inline SVG components per product type, drawn for the mockups, about 1 kB each. Neutrality: every
  company without a photo gets the same picture for its type, and a photo always replaces it.
- **One place field.** The suggestion list holds "Kasuta minu asukohta", matching towns from `PLACES`, then In-ADS results.
  Towns are matched locally, so search by town still works when In-ADS is down. This replaces the select and two buttons.
- **Home map** reuses `EstoniaMap` and the markers of the place pages. It loads after the form; the form works without it.
- **Dates travel.** `kuupaev` and `kuni` go from search to the company page and the booking form, so nobody enters them
  twice. The street address stays out of URLs, as now.
- **Price shown.** The display rule is unchanged: a total only for confirmed rates, otherwise "alates X €" or "Küsi hinda". The
  company page's bar follows it, and shows "Broneeri" only when `isBookingOpen`; otherwise it offers contact.
- **Booking steps are one form.** All fields stay mounted and steps only hide them, so `sendBooking` and its validation do not
  change. A server error opens the step of the first wrong field. Steps are kept in the history, so Back goes one step back.
- **Price in step 1.** `previewBooking` needs an address for delivery. Until step 2 it is asked for the rental alone and
  labelled "transpordita"; the submitted total is always the full one.
- **Days in step 1** come from the occupancy that already feeds the company page, for the chosen product. It returns free or
  not, never why. The server still decides on submit.
- **In the widget** the frame grows with its content, so a bar fixed to the bottom would be off screen. There the price and
  button follow the step. The company's `data-color` still replaces `primary`, with the text colour chosen by contrast.
- **Dashboard routes.** `/minu/<slug>` becomes the overview. New: `/minu/<slug>/leht` (contacts, products, links to photos,
  prices and calendars) and `/minu/<slug>/seaded` (booking settings, link and widget, export, statistics email, removal).
  Everything else keeps its address. Price confirmation stays on the overview, where reminder emails lead.
- **Statistics:** four 30-day figures, with the full table for 7, 30 and 90 days under "Kõik arvud".

Alternative considered: restyling page by page without tokens. Faster to start, but it leaves two looks for weeks and no
single place to change a colour.

## Risks / Trade-offs

- [Every push to `main` deploys staging] → each task group leaves the whole site usable; production waits for all of them.
- [Tests look for texts that change] → change the key's text in `et.ts` and make tests read it through `t()`.
- [A longer home page load because of the map] → the map is loaded after the form, and the page is measured before and after.
- [Hidden steps hide errors from screen readers] → focus moves to the step's heading, and errors are announced.
- [Parallel sessions edit the same files] → no other change runs while group 1 is open (shared checkout).

## Migration Plan

Groups 1–4 in order. Rollback is the previous Worker version; there is nothing in the database to undo.

## Open Questions

- A drawn logo: the word TubDays is enough for launch.
