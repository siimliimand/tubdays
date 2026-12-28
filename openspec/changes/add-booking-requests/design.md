## Context

`add-booking-setup` gives `unitOccupancy` and `bookingReady`. The pricing engine returns `exact` for `bookable`
companies; the availability engine gives the insert rule and `overlapCases`.

## Goals / Non-Goals

**Goals:** no double booking, no request forgotten, no personal data kept longer than needed.

**Non-Goals:** payment, deposits, customer accounts, reviews, response-rate ranking and pausing (later), SMS.

## Decisions

- **Table** `booking` (migration `0011`): company, product, unit, channel `portal|widget|link|manual`, status, start and
  end date, blocked interval, fulfilment and address, customer fields, price snapshot, terms snapshot, created,
  expires, token hash, decided, cancel reason.
- **Statuses** `unverified → request → confirmed → completed`, plus `declined`, `cancelled_by_customer`,
  `cancelled_by_company`, `expired`.
- **Email first.** A submitted form is `unverified` and holds nothing; the emailed link (1 h) turns it into a `request`.
  Otherwise anyone could fill a company's calendar with made-up requests.
- **One statement.** Verification assigns the unit with a single conditional `UPDATE` implementing `canInsert` over
  bookings, blocks and that unit's feed busy times, tried per free unit. Tested with `overlapCases` and two parallel
  requests for the last unit.
- **Hold** 24 h, reminder to the company after 8 h. Both are constants; the hold length is an open question in
  docs/09. A hold stops occupying at `expires_at` whether or not anything ran.
- **Workflow** per booking, id = booking id, payload only the id: remind the company, expire, remind the customer two
  days before, complete after the end. Every step re-reads the row and does nothing if the status moved on. A daily job
  corrects rows a lost instance left behind. Check current Workflows limits and local testing in the docs first.
- **Links** carry a random token, only its hash stored. Opening a link never changes anything; a button does, because
  mail scanners open links.
- **Price** is calculated on the server through `priceDisplay` with `bookable`; `company.price_status` is not changed.
  Delivery address comes from In-ADS. The snapshot is what was shown and never recalculated.
- **Alternatives** are offered after decline, expiry or company cancellation only for `portal` bookings. Widget and link
  customers belong to that company and are never shown others.
- **Abuse:** Turnstile, `BOOKING_RATE_LIMIT`, Origin check, at most 3 open requests per email.
- **Roles and retention.** Contract is between customer and company; for widget, link and manual bookings we are the
  company's processor. Personal fields are erased: unverified rows after 24 h; declined, expired and cancelled after 90
  days; others 12 months after the end. Dates, price and status stay.
- **Terms.** New `TERMS_VERSION` with the agreement; booking needs that version accepted.
- **Removal or claim undone** turns booking off; the admin is warned of future confirmed bookings before removing
  (docs/10 §10.2).
- **Statistics**: a `booking_request` referral event with its channel.

## Risks / Trade-offs

- [The email step loses some customers] → the form says to check mail; the link is one tap.
- [Company never answers] → expiry, then alternatives where allowed.
- [Legal texts are drafts] → the pilot switch stays off in production until reviewed.
