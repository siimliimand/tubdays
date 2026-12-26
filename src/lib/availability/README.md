# Availability engine

Pure functions that decide when a unit is free. No framework, database or dependencies. Import from `@/lib/availability`.

## Time

- `Instant` is UTC epoch milliseconds. Wrap raw numbers with `asInstant`, e.g. `asInstant(Date.now())`.
- `LocalDate` (`YYYY-MM-DD`) and `LocalTime` (`HH:mm`) are Europe/Tallinn.
- `toInstant(date, time)`: a time skipped in spring maps to the first instant after the gap (03:30 → 04:00);
  a time repeated in autumn maps to the earlier instant.
- No function reads the clock. Those that depend on the current time take `now`.

## Rules

- **Rental:** start of the delivery window on the start date to end of the pick-up window on the end date.
- **Blocked interval:** the rental plus `bufferBeforeHours` and `bufferAfterHours`, counted as elapsed hours.
- **Overlap:** intervals are half-open `[start, end)`, so `a.start < b.end && b.start < a.end`. Touching is fine.
- **Occupancy:** bookings and blocks occupy a unit. A hold (a booking `request`) occupies it only while `expiresAt > now`.
- **Assignment:** the free active unit with the lowest `sortOrder`, ties broken by id.

## Calling it

`OccupancyItem.start`/`end` is the **blocked** interval: store it with the booking. Buffers are not added again.
Imported calendar busy times (`{ start, end }`) are passed as `kind: "block"` with a `unitId`.

The caller filters by booking status before passing items in:

| Status | Pass as |
|---|---|
| `confirmed` | `booking` |
| `request` | `hold` with `expiresAt` |
| `completed` | `booking` while the blocked interval has not ended (cleaning buffer), otherwise omit |
| `declined`, `cancelled_by_*`, `expired` | omit |

`units` passed to `freeUnits`, `assignUnit` and `calendarMonth` must all belong to one product.

```ts
const blocked = blockedInterval(product, "2027-06-12", "2027-06-13");
const result = assignUnit(units, blocked, occupancy, asInstant(Date.now()));
// { ok: true, unit } or { ok: false, code: "NO_UNIT_AVAILABLE" }
```

## Calendar month

`calendarMonth` rates each date by a 1-day rental starting that day: `free`, `partial` (some units taken),
`booked`, or `unknown` when `hasSource` is false. Because that rental runs into the next day, an all-day block
on the 23rd also makes the 22nd unavailable.

## The SQL must match

The database's conditional insert must implement the same rule as `canInsert`. Sketch (table and column names are
not final; `:start`/`:end` are the new blocked interval):

```sql
INSERT INTO booking (...)
SELECT ...
WHERE NOT EXISTS (
  SELECT 1 FROM booking b
  WHERE b.unit_id = :unit
    AND (b.status = 'confirmed'
      OR (b.status = 'request' AND b.expires_at > :now)
      OR (b.status = 'completed' AND b.block_end > :now))
    AND b.block_start < :end AND :start < b.block_end
)
AND NOT EXISTS (
  SELECT 1 FROM block k
  WHERE k.unit_id = :unit AND k.block_start < :end AND :start < k.block_end
);
```

Database tests should run every entry of `overlapCases` against the insert and get the same `expected` result.
