## 1. Contract (do first, commit on its own, after `add-booking-setup` group 1)

- [x] 1.1 Schema and migration `0011`; bookings added to `unitOccupancy`
- [x] 1.2 Workflow class exported from `worker/index.ts`, binding and `BOOKING_RATE_LIMIT` in every environment
- [x] 1.3 Stubs `<BookingFlow slug channel>` and `<BookButton slug>` (on the company page)

## 2. Rules and data

- [ ] 2.1 Pure functions in `src/lib/booking/`: status transitions, rental interval, retention, with tests
- [ ] 2.2 Conditional unit assignment, with `overlapCases` and parallel-request Workers tests

## 3. Customer

- [ ] 3.1 Booking form, server price, submit and email verification, with abuse tests
- [ ] 3.2 `/broneering/<token>`: status and cancel

## 4. Company and time

- [ ] 4.1 `/minu/[slug]/broneeringud`: confirm, decline, cancel, manual entry; access tests
- [ ] 4.2 Estonian emails for every change, with the no-competitors tests
- [ ] 4.3 Workflow steps and the daily correction and erasure job
- [ ] 4.4 Company terms with the data processing agreement, privacy text, admin warning before removal

## 5. Checks

- [ ] 5.1 `npm test`, typecheck, lint and build pass
- [ ] 5.2 On staging, request, confirm and cancel a booking from a phone; let another expire
