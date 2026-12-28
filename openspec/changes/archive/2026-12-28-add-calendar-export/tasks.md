## 1. Contract (do first, commit on its own, after `add-booking-requests` group 1)

- [x] 1.1 Schema and migration `0012` (`calendar_export`, `booking_conflict`)

## 2. Export

- [x] 2.1 Pure iCal writer in `src/lib/calendar-export/`, with tests for folding, escaping, DST and a round trip
      through the parser
- [x] 2.2 Parser skips the portal's own UIDs, with a test
- [x] 2.3 `/ical/[token]` route and `/minu/[slug]/eksport`, with Workers and access tests

## 3. Conflicts

- [x] 3.1 Pure overlap rule with tests
- [x] 3.2 Job after `calendar-sync`, email, dashboard flag and dismiss

## 4. Checks

- [x] 4.1 `npm test`, typecheck, lint and build pass
- [ ] 4.2 On staging, subscribe from Google, Apple and Outlook and cause one clash
