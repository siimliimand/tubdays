## 1. Setup

- [x] 1.1 Add `vitest` and the minimal shared `vitest.config.ts` if missing
- [x] 1.2 Check that `ical.js` works in the Workers runtime (no Node-only APIs); otherwise choose an alternative and record it in design.md
- [x] 1.3 Create anonymised fixture feeds: Google, Apple, Outlook exports; all-day, timed, TZID, floating, recurring, cancelled, transparent, broken event

## 2. Parsing

- [x] 2.1 `parseBusyIntervals()` for single events (timed, all-day, TZID, UTC, floating, missing DTEND/DURATION)
- [x] 2.2 Recurring events: RRULE expansion within the window, EXDATE, RECURRENCE-ID overrides, occurrence cap
- [x] 2.3 Ignore cancelled and transparent events
- [x] 2.4 Options: allDayOnly, includeKeywords, excludeKeywords (exclude wins)
- [x] 2.5 Output only uid/start/end/allDay; warnings for skipped events; `NOT_ICAL` for invalid documents
- [x] 2.6 Tests for every spec scenario using the fixtures, including DST weeks

## 3. Fetching

- [x] 3.1 URL validation (https only, webcal rewrite, refuse IP literals/localhost/internal names)
- [x] 3.2 `fetchFeed()` with timeout, 5 MB limit, conditional headers, error codes
- [x] 3.3 Tests with a mocked `fetch` (no live network)

## 4. Finish

- [x] 4.1 `index.ts` exports and module `README.md` (including how to find the secret iCal link in Google, Apple and Outlook)
- [x] 4.2 Reconcile time zone helpers with add-availability-engine if it's already merged
- [x] 4.3 `npm test` and typecheck pass
