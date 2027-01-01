## Why

The site works but looks like a prototype: no brand, no images, every heading the same weight, a booking form that is one
long page and a dashboard that is one long list. Companies will judge the portal by how their own page looks, so this comes
before the directory launch and the first invitations (docs/06 §6.1, §6.3).

The owner chose direction "B. Selge" on 2027-01-01. Screens: <https://claude.ai/artifact/E6p3V9WEHyvVGP4DPUYqgW>.

## What Changes

- The brand TubDays in the header, titles and emails, and one set of colours, type, buttons, fields and cards.
- An illustration for each product type, shown where a company has no photo.
- Home: one search (place, dates, type) next to the map of all companies.
- Search on a phone: map and results first, filters behind a button.
- Company page: days, price and the booking button together, and the button always in reach.
- Booking: three steps with a running price, in place of one long form.
- Dashboard: four sections with a tab bar on phones; requests to answer come first.
- Customers and companies are addressed as "sina" in the interface; legal texts and invitations keep "teie".
- **Removed:** the automatic dark theme.

Implements docs/02 §2.4 and §2.6, docs/03 §3.3 (rule 2), §3.5 and §3.7. Roadmap phases 1a, 1b and 2. No new product
features: what companies and customers can do stays the same.

## Capabilities

### New Capabilities
- `visual-design`: brand, shared look, illustrations, contrast and touch sizes, form of address.
- `booking-steps`: the three steps of the booking form, on the site, the booking link and the widget.

### Modified Capabilities
- `directory-pages`: what the home page and company page show first.
- `location-search`: one field for every way to choose a place; filters on phones.
- `company-dashboard`: sections, tab bar and what comes first.

## Impact

- **Owns:** `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/components/{ui,illustration,layout,company,
  search,booking,account}/`, `src/components/admin/styles.ts`, `src/components/calendar/AvailabilityWeeks.tsx`,
  `src/components/booking-setup/MonthGrid.tsx`, `src/app/otsi/`, `src/app/rendifirma/`, `src/app/minu/`.
- **Shared:** `src/lib/i18n/et.ts`. This change rewrites existing texts, so no other change should edit it meanwhile.
- **Depends on:** `add-booking-setup` and `add-booking-requests` (built; only their staging checks are open). Do those checks
  after this change, on the new screens.
- No migration, binding or new dependency. Existing addresses stay, because emails link to them.
