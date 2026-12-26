## 1. Setup

- [ ] 1.1 Add `vitest` and the minimal shared `vitest.config.ts` if missing
- [ ] 1.2 Create `src/lib/availability/types.ts` (Instant, LocalDate, LocalTime, Interval, Unit, OccupancyItem, Product time windows and buffers)

## 2. Time

- [ ] 2.1 Implement `tz.ts`: `toInstant(date, time)` and `toLocal(instant)` for Europe/Tallinn with gap/overlap handling
- [ ] 2.2 Tests for all DST transitions 2026–2030, the spec scenarios, and midnight edge cases

## 3. Intervals and occupancy

- [ ] 3.1 `rentalInterval()` and `blockedInterval()` from dates, windows and buffers
- [ ] 3.2 `overlaps()` (half-open) and the exported `overlapCases` table
- [ ] 3.3 `isOccupying(item, now)` covering confirmed bookings, active and expired holds, blocks
- [ ] 3.4 `canInsert(unitId, interval, occupancy, now)` with tests driven by `overlapCases`

## 4. Products and calendar

- [ ] 4.1 `freeUnits()` and `assignUnit()` (active units only, lowest sortOrder then id, `NO_UNIT_AVAILABLE`)
- [ ] 4.2 `calendarMonth(product, units, occupancy, month, now, hasSource)` returning per-day `free|partial|booked|unknown`
- [ ] 4.3 Performance test: month view with 1,000 occupancy items completes quickly (e.g. < 50 ms)

## 5. Finish

- [ ] 5.1 `index.ts` exports and module `README.md` explaining the rules (and the SQL condition that must match)
- [ ] 5.2 `npm test` and typecheck pass
