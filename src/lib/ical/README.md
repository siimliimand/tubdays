# iCal feed import

Turns a calendar link into busy times. Import from `@/lib/ical`. The cron Worker, the `calendar_feed` table and the
dashboard come later in Phase 1.5.

```ts
const feed = await fetchFeed(url, { etag, lastModified });
if (!feed.ok || feed.notModified) return; // feed.code on failure; keep the previous intervals

const parsed = parseBusyIntervals(feed.text, {
  from: Date.now(),
  to: Date.now() + 365 * 86_400_000,
  options: { allDayOnly: false, includeKeywords: ["tünn"], excludeKeywords: [] },
});
// { ok: true, intervals: [{ uid, start, end, allDay }], warnings } or { ok: false, code: "NOT_ICAL" }
```

## Rules

- `start`/`end` are UTC epoch ms, half-open. Pass them to the availability engine as `kind: "block"` with a `unitId`.
- Floating times and all-day dates are Europe/Tallinn. A `TZID` uses the feed's `VTIMEZONE`, then `Intl`, then
  Tallinn with an `UNKNOWN_TIMEZONE` warning.
- Cancelled and "free" (transparent) events are ignored, as are timed events with no length.
- Events with a UID ending in `@tubdays.com` are ignored: the portal exported them.
- A moved or cancelled instance of a series replaces the original occurrence.
- **Warnings mean some busy time may be missing.** Show them to the company; do not present such a feed as complete.
- Titles are used for the keyword filters only. Titles, descriptions, locations and attendees are never returned or
  logged. **Do not log the feed URL or body either:** the URL is the calendar's secret.

## Limits

- 5,000 recurring occurrences per feed inside the window. Rule expansion is also limited in total work.
- Supported recurrence: `DAILY`, `WEEKLY`, `MONTHLY`, `YEARLY` with `INTERVAL` (up to 1,000), `COUNT`, `UNTIL`,
  `BYDAY`, `BYMONTHDAY`, `BYMONTH`, `BYSETPOS`, `WKST`. For other rules only the first occurrence is kept, with a
  warning.
- `RDATE` and `RANGE=THISANDFUTURE` are not expanded (warning).
- Fetching: `https` or `webcal` to a public host name, 10 s, 5 MB, up to 5 redirects, each checked like the first URL.
  Host names are not resolved first; Workers cannot reach private networks.

## Finding the calendar link

Menu names are as of writing and may change.

- **Google Calendar** (computer): Settings → pick the calendar under "Settings for my calendars" → "Integrate
  calendar" → **Secret address in iCal format**. A work or school account may hide it.
- **Apple iCloud**: in Calendar, open the calendar's sharing settings → turn on **Public Calendar** → copy the link
  (`webcal://…`). Anyone who has the link can read the calendar.
- **Outlook.com / Microsoft 365** (web): Settings → Calendar → Shared calendars → **Publish a calendar** → choose the
  calendar and at least "titles and locations" (keyword filters need titles) → Publish → copy the **ICS** link.

A company can reset the link there if it leaks. Calendar services may update these feeds hours late, so show when a
feed was last synced and tell companies to expect a delay.

## Fixtures

The files in `__fixtures__` are hand-written to look like Google, Apple and Outlook exports, with invented data. Add
real exports when available, after removing every name, address, phone number, e-mail and link.
