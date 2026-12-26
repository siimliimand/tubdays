## Context

Most small rental companies keep bookings in Google Calendar ([docs/01](../../../docs/01-vision-and-principles.md)). Google, Apple and Outlook
all offer secret ICS URLs. Feeds are polled by a cron Worker every 10–15 minutes in Phase 1.5. That wiring isn't part of this change.

## Goals / Non-Goals

**Goals:** correct busy intervals from real-world feeds; safe fetching of user-supplied URLs; no personal data retained.

**Non-Goals:** iCal **export** (Phase 2), Google Calendar API, storing feeds, cron scheduling, mapping intervals to units (later; one feed per unit or company).

## Decisions

1. **Use `ical.js`** (Mozilla, pure JS) for parsing and RRULE expansion, after checking that it runs in Workers (no Node APIs). *Alternative:* a custom parser. RRULE and time zone handling are hard to get right, so prefer the proven library. Wrap it, so it could be replaced.
2. **Time zones:** for `TZID`s, prefer the feed's `VTIMEZONE` definitions (ical.js supports them); fall back to `Intl` for IANA names. Floating times and all-day dates use Europe/Tallinn. Share the conversion approach with add-availability-engine (reconcile after merging).
3. **Window-limited expansion** (`from`/`to`, typically now → +12 months) with an occurrence cap (5,000) to protect CPU time in Workers.
4. **Filtering before stripping:** keyword filters need the summary, so filter first, then return only `uid/start/end/allDay`.
5. **Fetching:** `fetch` with `AbortSignal.timeout(10000)`, streaming the body with a byte counter (stop at 5 MB). URL checks reject non-https, IP literals, `localhost` and `.local`/`.internal` hosts. Workers can't reach private networks anyway; the checks add defence in depth.
6. **Fixtures:** collect anonymised sample feeds (Google, Apple, Outlook exports) as test fixtures; never commit real customer data.
7. Same shared minimal `vitest.config.ts` rule as add-pricing-engine.

## Implementation notes

- `ical.js` 2.2.1 runs in the Workers runtime (checked: parsing, `VTIMEZONE` offsets, rule expansion). About 23 kB gzipped.
- Each `VEVENT` is parsed on its own, keeping only the properties needed, so one broken event cannot fail the feed and descriptions are never parsed. A calendar without `END:VCALENDAR` is `NOT_ICAL`, because a cut-off feed would look free.
- `ical.js` retries a rule that never matches (30 February) without end. Expansion stops at the window's end year and after a fixed number of steps; `VTIMEZONE`s with non-yearly rules are ignored in favour of `Intl`.
- The 5,000 cap counts recurring occurrences that overlap the window, so old series do not use it up.
- Redirects are followed by hand, so that every hop passes the URL checks.
- Time zone conversion is shared with the availability engine (`wallToUtc`).
- Not expanded, with a warning: `RDATE`, `RANGE=THISANDFUTURE`, sub-daily rules, `BYWEEKNO`, `BYYEARDAY`.
- The fixtures are hand-written imitations; real Google, Apple and Outlook exports still need to be collected and tried.

## Risks / Trade-offs

- [ical.js bundle size/CPU in Workers] → Measure; the polling job runs in a cron/queue consumer, not in page requests.
- [Companies put non-booking events in the same calendar] → Keyword and all-day options, plus a preview in the dashboard later ("we see these days as booked").
- [Google feed delay (Google may refresh secret ICS links slowly)] → Show "last synced" time; document the expected delay to companies.

## Open Questions

- One feed per unit, or one feed per company with keywords per unit? Support both in the later Phase 1.5 change; this library works for either.
