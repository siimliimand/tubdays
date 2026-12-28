## Context

`src/lib/ical/` parses feeds. `calendar-sync` stores merged busy times per feed, without titles or ids.

## Goals / Non-Goals

**Goals:** bookings visible in Google, Apple and Outlook; clashes noticed.

**Non-Goals:** writing into a company's calendar (Google API and its verification), resolving clashes automatically.

## Decisions

- **Link** `/ical/<token>.ics`, 32 random bytes. Only the SHA-256 is stored, so the link is shown once; a new one
  revokes the old. Table `calendar_export(id, company_id, unit_id?, token_hash, created_at, last_fetched_at)`.
- **Content:** confirmed and completed bookings, blocks, and requests marked tentative, from 30 days back. Title: unit
  name and "Broneering"; description: the dashboard link. **No customer name, phone or address**, because the file ends
  up in third-party calendars. Imported busy times are not exported back.
- **Format:** RFC 5545 by pure functions: CRLF, folding by octets, escaping, UTC times.
- **No echo.** UIDs end in `@tubdays.com`, and the parser skips events with such a UID.
- **Conflicts.** After each sync, a confirmed future booking whose rental interval (without buffers) overlaps busy time
  of its unit's feed gets a row `booking_conflict(booking_id, detected_at, dismissed_at?)`, one email and a dashboard
  flag. Nothing is changed. Migration `0012`. The row also has `emailed_at`, so that a failed send is tried again.
- **Same booking written twice.** Companies often type a portal booking into their own calendar too, which looks like a
  clash. "This is the same booking" dismisses it for good.
- **Unknown token** answers 404; the route is rate limited by the existing limiter and never logs the token.

## Risks / Trade-offs

- [Google refreshes subscribed calendars only every few hours] → the page says so; emails remain the immediate notice.
- [False clashes] → dismissible, and never blocks anything.
- [A leaked link shows when a company is busy] → no customer data in it, and it can be revoked.
