## Why

Booking needs things the portal does not have: the physical tubs a company owns, the time it needs around each rental,
days it cannot rent, and its rental terms. The plan wants a company to set these up alone (docs/03 §3.7, §3.13).

## What Changes

- Units per product, delivery and pick-up times, buffers, rental terms and cancellation policy.
- A calendar per unit where the company blocks days.
- Linked calendars are assigned to a unit.
- An on/off switch for booking, usable only for companies the admin admits to the pilot.
- Availability of a company with units counts blocks as well as calendar busy times.

## Capabilities

### New Capabilities

- `booking-setup`: inventory, blocks, booking settings and readiness.

### Modified Capabilities

- `availability-display`: availability is answered per unit.

## Impact

- **Phase / docs**: Phase 2, docs/03 §3.4, §3.7, §3.12.
- **Owns**: `src/lib/booking-setup/`, `src/components/booking-setup/`, `src/lib/calendar/`,
  `src/app/minu/[slug]/{broneerimine,kalender,kalendrid}/`, the pilot switch on the admin company page.
- **Contract (group 1, first of this wave)**: migration `0010`, `unitOccupancy` and `bookingReady`, which the other
  three changes use.
- **Depends on**: nothing unimplemented.
- **Data**: three new tables and one new column. Block notes may name a person; see the design.
