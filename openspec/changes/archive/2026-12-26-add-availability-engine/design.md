## Context

Bookings are day-based with delivery and pick-up time windows, buffers for cleaning, and request holds that expire
([docs/03 §3.4–3.6](../../../../docs/03-phase2-booking-system.md#34-core-concepts)). D1 has no exclusion constraints, so the overlap rule
is enforced by a conditional insert ([docs/04 §4.5](../../../../docs/04-technical-architecture.md#45-data-model-and-preventing-double-booking)), and it must match this module exactly.

## Goals / Non-Goals

**Goals:** a correct, tested model of occupancy; time zone correctness; one overlap rule shared with SQL.

**Non-Goals:** pricing, persistence and SQL (later), iCal parsing (add-ical-import), Google sync, recurring blocks (add later if needed).

## Decisions

1. **Instants are UTC epoch milliseconds** (`Instant` branded number). Local values use `LocalDate` (`YYYY-MM-DD`) and `LocalTime` (`HH:mm`).
2. **Time zone conversion without dependencies:** use `Intl.DateTimeFormat` with `timeZone: 'Europe/Tallinn'` to find the offset, with an iteration that handles gaps and overlaps. Works in Workers and Node. *Alternative:* the Temporal API or a polyfill. Revisit when Temporal is available in Workers by default.
3. **Half-open intervals** everywhere; touching ≠ overlapping. The SQL condition later is `existing.block_start < :end AND :start < existing.block_end`.
4. **Occupancy input is a flat list** `{ unitId, start, end, kind: 'booking'|'hold'|'block', expiresAt? }`, already filtered by status by the caller. Hold expiry is still checked here against `now`, so the rule lives in one place.
5. **Deterministic assignment** (lowest sortOrder, then id): predictable for companies, easy to test.
6. **Calendar status uses the standard 1-day rental** per day. That's simple and matches how customers search.
7. **`overlapCases`** is exported as data (inputs + expected), so the D1 layer can prove it's equivalent.
8. Same shared minimal `vitest.config.ts` rule as add-pricing-engine.

## Risks / Trade-offs

- [Intl-based offset calculation is subtle] → Test every DST transition 2026–2030 plus normal days.
- [Month view performance with many bookings] → Data per company is small, so each day is checked directly against the list (no sorting); a benchmark test with 1,000 items guards it.
- [Partial-day blocks from imported calendars] → Any overlap occupies the unit; "all-day only" filtering is decided in add-ical-import.

## Open Questions

- Default hold length (12 h or 24 h). The module takes `expiresAt`, so it isn't affected.
