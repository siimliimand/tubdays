## Why

Phase 1.5 tests the riskiest assumption of the booking system: will companies share their availability? A company pastes
the calendar link it already uses, and the portal shows free or booked. The iCal reader and the availability engine exist;
nothing connects them to companies (docs/03 §3.1).

## What Changes

- The dashboard lets a company add one calendar link per tub, with keyword and all-day filters, and see sync problems.
- A cron run every 15 minutes reads the feeds. Only busy times are stored; the link is stored encrypted.
- Search gets dates and an "only free" filter; the company page and result cards show "Vaba", "Hõivatud" or
  "Saadavus pole teada".
- "Availability known" becomes a published ranking factor.
- The admin sees how many claimed companies connected a calendar (Gate 1.5).

Implements docs/03 §3.1, docs/02 §2.4. Roadmap phase 1.5.

**Not included:** booking, calendar export, date-dependent prices, comparing clicks by availability (referral events hold no
such field).

## Capabilities

### New Capabilities
- `calendar-feeds`: connecting, syncing and storing calendar links.
- `availability-display`: dates in search and what visitors are told.

### Modified Capabilities
- `ranking`: adds availability known.

## Impact

- **Owns:** `src/lib/calendar/`, `src/components/calendar/`, `src/app/minu/[slug]/kalendrid/`, `src/app/admin/calendars/`,
  `src/app/otsi/`, `src/lib/search/`, `src/components/search/`, `src/lib/directory/rank.ts`, `src/app/kuidas-jarjestame/`.
- **Shared, edited in task group 1 only:** `src/lib/db/schema.ts`, `migrations/` (`0003`), `wrangler.jsonc`, `worker/`,
  `src/lib/directory/{types,read}.ts`, `CompanyCard.tsx`, the company, dashboard and privacy pages, `AdminNav.tsx`.
- **Shared, insert only:** `src/lib/i18n/et.ts` (`calendar.`).
- **Uses without editing:** `src/lib/ical/`, `src/lib/availability/`, `src/lib/account/`.
- **Depends on:** nothing unmerged. Its task group 1 goes first of the four.
- **Cloudflare:** a second cron trigger and a `FEED_KEY` secret. No new dependencies.
