# ical-feed-import Specification

## Purpose
Turn external calendar feeds (Google, Apple, Outlook) into busy intervals: safe fetching of user-supplied links and parsing without keeping personal data. Implemented in `src/lib/ical/`.
## Requirements
### Requirement: Busy intervals from events
`parseBusyIntervals(icsText, { from, to, options })` SHALL return busy intervals `{ uid, start, end, allDay }` (UTC epoch ms, half-open) for every event occurrence that overlaps the window `[from, to)`, sorted by start.

#### Scenario: Timed event with TZID
- **WHEN** an event has `DTSTART;TZID=Europe/Tallinn:20270612T120000` and `DTEND;TZID=Europe/Tallinn:20270613T120000`
- **THEN** the interval is 2027-06-12T09:00Z → 2027-06-13T09:00Z

#### Scenario: All-day event
- **WHEN** an event has `DTSTART;VALUE=DATE:20270623` and `DTEND;VALUE=DATE:20270625`
- **THEN** the interval covers 2027-06-23 00:00 to 2027-06-25 00:00 Tallinn local time, converted to UTC, with `allDay: true`

#### Scenario: Missing DTEND
- **WHEN** an all-day event has no DTEND and no DURATION
- **THEN** it lasts one day; a timed event without DTEND/DURATION lasts 0 and is ignored

#### Scenario: Floating time
- **WHEN** a timed event has no TZID and no `Z`
- **THEN** it's interpreted as Europe/Tallinn local time

### Requirement: Recurring events
The parser SHALL expand `RRULE` (FREQ DAILY/WEEKLY/MONTHLY/YEARLY with INTERVAL, COUNT, UNTIL, BYDAY, BYMONTHDAY), remove `EXDATE` occurrences, and replace occurrences overridden by events with a matching `RECURRENCE-ID`. Expansion SHALL stop at the window end and SHALL be limited to 5,000 occurrences per feed.

#### Scenario: Weekly block
- **WHEN** an event repeats every Saturday (`FREQ=WEEKLY;BYDAY=SA`) and the window is June 2027
- **THEN** there is one interval for each Saturday in June 2027

#### Scenario: Exception removed
- **WHEN** the same rule has `EXDATE` for 2027-06-19
- **THEN** 2027-06-19 has no interval

### Requirement: Ignored events
Events with `STATUS:CANCELLED` or `TRANSP:TRANSPARENT` SHALL be ignored.

#### Scenario: Cancelled booking
- **WHEN** an event has `STATUS:CANCELLED`
- **THEN** it produces no interval

### Requirement: Feed options
Options SHALL support `allDayOnly` (ignore timed events), `includeKeywords` (keep only events whose summary contains any keyword, case-insensitive) and `excludeKeywords` (drop events whose summary contains any). Exclude wins over include.

#### Scenario: Keyword filter
- **WHEN** includeKeywords is ["tünn"] and an event summary is "Tünn #2 – Mets"
- **THEN** the event is kept

### Requirement: No personal data kept
The result SHALL contain only `uid`, `start`, `end` and `allDay`. Summaries, descriptions, locations and attendees SHALL NOT be returned or logged.

#### Scenario: Output fields
- **WHEN** an event has a summary with a customer's name
- **THEN** the returned interval has no summary field

### Requirement: Robust parsing
The parser SHALL handle line folding, CRLF and LF line endings, escaped characters, and a UTF-8 BOM. A single malformed event SHALL be skipped and counted in `warnings` without failing the whole feed. A document that isn't a VCALENDAR SHALL return `{ ok: false, code: "NOT_ICAL" }`.

#### Scenario: One broken event
- **WHEN** a feed has 10 events and one has an invalid DTSTART
- **THEN** 9 intervals are returned and `warnings` contains 1 entry

### Requirement: Safe fetching
`fetchFeed(url, { etag, lastModified })` SHALL accept only `https:` URLs (and `webcal:` rewritten to `https:`), SHALL refuse IP-literal hosts and `localhost`, SHALL time out after 10 s, SHALL stop reading after 5 MB, and SHALL send `If-None-Match`/`If-Modified-Since` when given. It SHALL return `{ ok: true, notModified }` or `{ ok: true, text, etag, lastModified }` or `{ ok: false, code }` with codes `INVALID_URL`, `TIMEOUT`, `TOO_LARGE`, `HTTP_<status>`, `NETWORK`.

#### Scenario: webcal link
- **WHEN** the URL is `webcal://calendar.google.com/calendar/ical/x/basic.ics`
- **THEN** it's fetched as `https://calendar.google.com/calendar/ical/x/basic.ics`

#### Scenario: Not modified
- **WHEN** the server answers 304
- **THEN** the result is `{ ok: true, notModified: true }`

#### Scenario: Local address refused
- **WHEN** the URL is `https://127.0.0.1/feed.ics`
- **THEN** the result is `{ ok: false, code: "INVALID_URL" }` and no request is made

