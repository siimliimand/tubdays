## Why

A company should be able to take bookings on its own channels, with no competitors in sight: a link for companies with
only Facebook, and a widget for websites (docs/03 §3.9).

## What Changes

- A standalone booking page per company.
- An embeddable version, a small script that sizes it, and a plain iframe snippet.
- A dashboard page with the link and the snippets.
- Other pages of the portal refuse to be framed.

## Capabilities

### New Capabilities

- `booking-link-and-widget`: a company's own booking channels.

### Modified Capabilities

None.

## Impact

- **Phase / docs**: Phase 2, docs/03 §3.3, §3.9.
- **Owns**: `src/app/broneeri/`, `src/app/vidin/`, `public/widget/`, `src/app/minu/[slug]/jaga/`, `src/proxy.ts`.
- **Depends on**: `<BookingFlow>` from `add-booking-requests` group 1. No migration.
- **Data**: none new.
