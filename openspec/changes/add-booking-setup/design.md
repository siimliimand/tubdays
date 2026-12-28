## Context

`src/lib/availability/` already models units, buffers, holds and blocks, and states the rule the database insert must
follow. The database has products, rates, extras, delivery rules and calendar feeds, where one feed is one unit.

## Goals / Non-Goals

**Goals:** a company sets up from a phone, and one function says what occupies a unit.

**Non-Goals:** booking itself (`add-booking-requests`), staff accounts, seasons and date packages, drawn delivery zones.

## Decisions

- **Migration `0010`, add only.** `unit(id, product_id, name, sort_order, active)`;
  `block(id, unit_id, block_start_ms, block_end_ms, note?)`;
  `booking_settings(company_id pk, allowed, enabled, delivery_from, delivery_to, pickup_by, rental_terms,
  cancellation_policy, updated_at)`; `product_buffer(product_id pk, before_hours, after_hours)`;
  `calendar_feed.unit_id?`.
- **Rental days.** A booking runs from the delivery window on the first day to the pick-up time on the end date, and the
  end date is exclusive for price, as in the pricing engine. A one-day rental on the 12th is picked up on the 13th.
- **Occupancy contract.** `unitOccupancy(db, companyId, interval, now): { units, occupancy }` returns
  `OccupancyItem[]` from blocks and the busy times of each unit's feed. `add-booking-requests` adds bookings to it.
- **Buffers** are per product in elapsed hours, 0–72. Note on the settings page that an all-day calendar event on the
  pick-up day refuses a rental ending that morning.
- **Terms** start from an Estonian template the company edits. Plain text, 3000 characters each.
- **Readiness.** `bookingReady(companyId)` lists what is missing: `allowed`; accepted current company terms; an active
  product with a fresh rate and an active unit; delivery or pick-up usable; times and both texts; every linked calendar
  assigned to a unit. `enabled` can be true only when nothing is missing, and reads are treated as off when something
  becomes missing later (for example rates going stale).
- **Pilot.** `allowed` is set by the admin behind Access, so that pilot companies start together (docs/03 §3.12).
  Booking does not change ranking: `availabilityKnown` still comes from linked calendars only, which every company can
  connect. A portal rule forbids an early-access advantage.
- **Availability.** For a company with active units: a unit is busy from its feed or a block. Unit with a feed that is
  not trusted → unknown; unit without a feed → answered only if booking is on. Companies without units keep today's
  feed-per-tub rule.
- **Block notes** are optional, 200 characters, never public, and deleted with the block; past blocks are purged after
  12 months.

## Risks / Trade-offs

- [Too much setup for a sole trader] → a checklist with links, defaults for times and texts, one unit pre-made per
  product.
- [A tub without a calendar looks free though it is used elsewhere] → only when the company itself turned booking on,
  and every booking is still a request it confirms.
