## Why

Phase 1.5 tests the riskiest assumption cheaply: companies paste the iCal link of the calendar they already use, and the portal shows
free/booked days ([docs/03 §3.1](../../../docs/03-phase2-booking-system.md#31-phase-15-availability-by-calendar-link-jun--jul-2027)). Parsing real-world
calendar feeds (Google, Apple, Outlook) is the hard part: time zones, all-day events, recurring events, cancellations. It's a pure library, so it can be
built and hardened now, well before Phase 1.5 starts.

## What Changes

- New module `src/lib/ical/` that turns an ICS document into busy intervals (UTC) within a time window
- Support for all-day and timed events, `TZID` time zones, UTC and floating times, recurring events (`RRULE`, `EXDATE`, modified instances via `RECURRENCE-ID`)
- Ignoring cancelled and "free" (transparent) events
- Per-feed options: all-day events only, keyword include/exclude filter on event titles
- Safe fetching helper: URL validation, timeout, size limit, conditional requests (ETag/Last-Modified), clear error codes
- Privacy: only intervals and event UIDs are kept; titles and descriptions are dropped after filtering

## Capabilities

### New Capabilities
- `ical-feed-import`: fetching and parsing external calendar feeds into busy intervals

### Modified Capabilities
<!-- none -->

## Impact

- **Owns:** `src/lib/ical/**`
- **Shared touch points:** `package.json` (`ical.js` or the chosen parser; `vitest`); root `vitest.config.ts` if missing (same minimal content as add-pricing-engine)
- **Dependencies:** none. Output intervals use the `{ start, end }` UTC-millisecond format that add-availability-engine accepts as blocks. The cron Worker, the `calendar_feed` table and the dashboard UI come later in Phase 1.5
- **Security:** fetching user-supplied URLs must not reach internal or non-HTTP targets
