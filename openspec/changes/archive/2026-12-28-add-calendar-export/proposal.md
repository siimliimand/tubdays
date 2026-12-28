## Why

Companies live in their own calendars. Portal bookings must show up there, and a clash between the two must be noticed
(docs/03 §3.6, §3.8).

## What Changes

- Secret, revocable iCal links per company or unit to subscribe to.
- The import ignores events the portal itself exported.
- A confirmed booking that overlaps a calendar event is flagged on the dashboard and emailed once.

## Capabilities

### New Capabilities

- `calendar-export`: iCal export and conflict flags.

### Modified Capabilities

None.

## Impact

- **Phase / docs**: Phase 2, docs/03 §3.6, §3.8.
- **Owns**: `src/lib/ical/`, `src/lib/calendar-export/`, `src/app/ical/`, `src/app/minu/[slug]/eksport/`.
- **Contract**: migration `0012`, after `add-booking-requests` group 1.
- **Shared**: one line in the frequent jobs of `worker/jobs.ts`.
- **Data**: exported events carry no customer data. Google two-way sync is not part of this.
