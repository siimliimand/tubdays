## Why

This is the booking system itself: a customer sees an exact price, asks for dates, the dates are held, and the company
confirms or declines (docs/03 §3.5, §3.6).

## What Changes

- A booking form with exact price; the customer confirms their email, then the dates are held.
- The company confirms, declines, cancels, or enters a phone booking, from its dashboard.
- Emails at every status change; a Workflow per booking for reminders and expiry.
- Company terms gain the data processing agreement and booking duties.
- Booking personal data is erased on a schedule.

## Capabilities

### New Capabilities

- `booking-requests`: the request flow, statuses, emails and retention.

### Modified Capabilities

None.

## Impact

- **Phase / docs**: Phase 2, docs/03 §3.5, §3.6, §3.10; docs/04 §4.5; docs/05 §5.4, §5.7.
- **Owns**: `src/lib/booking/`, `src/components/booking/`, `src/app/rendifirma/[slug]/broneeri/`,
  `src/app/broneering/`, `src/app/minu/[slug]/broneeringud/`, the company terms and privacy texts.
- **Contract**: migration `0011` and `<BookingFlow>`, after `add-booking-setup` group 1. The link and widget change
  places that component.
- **Setup**: a Workflow binding and a rate limit per environment.
- **Data**: customer name, email, phone, address and notes. Legal review before real use.
