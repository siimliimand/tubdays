# availability-calculation Specification

## Purpose
Decide when a rentable unit is free: Tallinn time conversion, rental and blocked intervals, the overlap rule shared with the database, unit assignment and calendar day status. Implemented as pure functions in `src/lib/availability/`.
## Requirements
### Requirement: Tallinn local time conversion
The engine SHALL convert a local date and time in `Europe/Tallinn` to a UTC instant and back, correctly across daylight saving changes. A non-existent local time (spring forward gap) SHALL map to the first valid instant after the gap; an ambiguous local time (autumn fall back) SHALL map to the earlier instant.

#### Scenario: Summer time
- **WHEN** converting 2027-06-12 12:00 Tallinn
- **THEN** the instant is 2027-06-12T09:00:00Z

#### Scenario: Winter time
- **WHEN** converting 2027-12-18 12:00 Tallinn
- **THEN** the instant is 2027-12-18T10:00:00Z

#### Scenario: Spring-forward gap
- **WHEN** converting 2027-03-28 03:30 Tallinn (does not exist)
- **THEN** the instant is 2027-03-28T01:00:00Z (04:00 local summer time)

### Requirement: Rental interval
A rental SHALL be the interval from the start of the delivery window on the start date to the end of the pick-up window on the end date, in local time, converted to UTC. The blocked interval SHALL extend this by the product's `bufferBeforeHours` and `bufferAfterHours`. Intervals are half-open `[start, end)`.

#### Scenario: Interval with buffer
- **WHEN** delivery window starts 12:00 on 2027-06-12, pick-up window ends 12:00 on 2027-06-13, buffer after = 12 h
- **THEN** the blocked interval is 2027-06-12 12:00 → 2027-06-14 00:00 local

### Requirement: Overlap rule
Two intervals SHALL overlap if and only if `a.start < b.end && b.start < a.end`. Touching intervals (one ends exactly when the next starts) SHALL NOT overlap.

#### Scenario: Back-to-back rentals
- **WHEN** booking A's blocked interval ends at 12:00 and booking B's blocked interval starts at 12:00 on the same unit
- **THEN** they do not conflict

### Requirement: What occupies a unit
A unit SHALL be occupied by: confirmed bookings, bookings in `request` status whose `expiresAt` is after `now`, and blocks (manual or imported). Declined, cancelled, expired and completed-in-the-past bookings SHALL NOT occupy it. A `request` whose `expiresAt` is at or before `now` SHALL be treated as expired.

#### Scenario: Expired hold frees the unit
- **WHEN** a request hold expired at 10:00 and now is 10:00
- **THEN** the unit is free for those dates

#### Scenario: Active hold blocks the unit
- **WHEN** a request hold expires at 18:00 and now is 10:00
- **THEN** the unit is occupied for the request's blocked interval

### Requirement: Product availability and unit assignment
For a product and a requested rental, the engine SHALL return the list of free active units and SHALL assign one deterministically: the free unit with the lowest `sortOrder`, ties broken by id. If none is free, it SHALL return `NO_UNIT_AVAILABLE`.

#### Scenario: Second unit assigned
- **WHEN** a product has units #1 and #2 and #1 is booked for the requested dates
- **THEN** unit #2 is assigned

#### Scenario: Inactive unit ignored
- **WHEN** the only free unit is inactive
- **THEN** the result is `NO_UNIT_AVAILABLE`

### Requirement: Insert check
A pure `canInsert(unitId, blockedInterval, occupancy, now)` function SHALL return `true` only if no occupying item on that unit overlaps the interval. The later D1 conditional insert MUST implement exactly this rule, and a shared table of test cases SHALL be exported for reuse in database tests.

#### Scenario: Shared test cases
- **WHEN** the database layer is tested later
- **THEN** it can import `overlapCases` from this module and expect the same results

### Requirement: Calendar day status
For a product and a month, the engine SHALL return a status per local date: `free` (at least one unit free for a standard rental starting that day), `partial` (some units occupied but at least one free), `booked` (no unit free), or `unknown` (the company has no availability source). The standard rental is the product's default 1-day rental with its time windows.

#### Scenario: Unknown availability
- **WHEN** the company has no connected calendar and doesn't use the booking system
- **THEN** every day is `unknown`

#### Scenario: Fully booked day
- **WHEN** both units of a product are occupied on 2027-06-23
- **THEN** 2027-06-23 is `booked`

### Requirement: Deterministic time
All functions SHALL take `now` as a parameter.

#### Scenario: Same inputs, same result
- **WHEN** a function is called twice with identical inputs including `now`
- **THEN** the results are identical

