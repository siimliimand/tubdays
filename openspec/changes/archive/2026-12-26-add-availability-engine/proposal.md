## Why

Real availability is what makes the portal more useful than Google, and double bookings would destroy companies' trust
([docs/03](../../../../docs/03-phase2-booking-system.md)). The rules for overlaps, buffers, pending holds and unit assignment
must be correct and identical everywhere: Phase 1.5 (calendar-link availability), Phase 2 (booking requests), the widget and the API.
As a pure library it can be built now, in parallel with everything else.

## What Changes

- New framework-free module `src/lib/availability/` with its own types
- Conversion between Tallinn local date/time and UTC instants, handling daylight saving changes
- Rental interval construction from delivery/pick-up dates and time windows, plus buffers
- Overlap rules for bookings, pending holds (until they expire) and blocks
- Product availability for a range: which units are free, and deterministic unit assignment
- Day-level calendar status (free / partly booked / booked / unknown) for month views
- A pure "can this booking be inserted" check that mirrors the database constraint used later

## Capabilities

### New Capabilities
- `availability-calculation`: intervals, buffers, overlaps, holds, unit assignment and calendar day status

### Modified Capabilities
<!-- none -->

## Impact

- **Owns:** `src/lib/availability/**`
- **Shared touch points:** `package.json` devDependency `vitest`; root `vitest.config.ts` if missing (same minimal content as add-pricing-engine)
- **Dependencies:** none. add-ical-import produces busy intervals in the format this module accepts as blocks (format defined here: `{ start: Instant, end: Instant }` in UTC milliseconds)
- **Used by:** Phase 1.5 availability display, Phase 2 booking flow and the D1 insert query (the SQL must implement the same overlap rule)
