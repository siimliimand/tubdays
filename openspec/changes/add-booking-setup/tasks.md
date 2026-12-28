## 1. Contract (do first, commit on its own)

- [x] 1.1 Schema and migration `0010`
- [x] 1.2 `unitOccupancy` (blocks and feeds) and `bookingReady` with their types and tests
- [x] 1.3 Dashboard links to the new pages, as stubs

## 2. Setup

- [ ] 2.1 Pure functions in `src/lib/booking-setup/`: validation, readiness, templates, with tests
- [ ] 2.2 `/minu/[slug]/broneerimine`: units, buffers, times, texts, checklist, switch; access tests
- [ ] 2.3 `/minu/[slug]/kalender`: month view per unit, add and remove blocks, usable on a phone; DST tests
- [ ] 2.4 Unit choice on the calendar links page
- [ ] 2.5 Admin pilot switch with an access test
- [ ] 2.6 Unit-based availability in `src/lib/calendar/`, with tests that ranking is unchanged
- [ ] 2.7 Daily purge of blocks older than 12 months

## 3. Checks

- [ ] 3.1 `npm test`, typecheck, lint and build pass
- [ ] 3.2 On staging, set up a test company completely from a phone
