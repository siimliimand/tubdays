# availability-display Specification

## Purpose
What visitors are told about a company's free and booked days. Implemented in `src/lib/calendar/`, `/otsi` and the company page.
## Requirements
### Requirement: Availability of a company
For a date range the system SHALL answer `free` if at least one trusted feed without warnings has no busy time in it,
`booked` if every feed is trusted and busy in it, and `unknown` otherwise. A feed is trusted when its last successful sync
is at most 24 hours old.

#### Scenario: One of two tubs
- **WHEN** one feed is busy and the other free
- **THEN** the company is `free`

#### Scenario: Stale feed
- **WHEN** the only feed last synced 25 hours ago
- **THEN** the company is `unknown`

#### Scenario: Warnings
- **WHEN** a feed with warnings shows no busy time
- **THEN** it does not make the company `free`

#### Scenario: Day boundaries
- **WHEN** a busy time ends at 00:00 Tallinn time on the chosen day
- **THEN** that day is free

#### Scenario: Summer time change
- **WHEN** the chosen day is 2027-03-28
- **THEN** it covers that Tallinn day, 23 hours

### Requirement: Dates in search
`/otsi` SHALL accept a first and optional last date, show each company's availability for them, offer an "only free" filter
and keep the dates in the URL.

#### Scenario: Past or bad date
- **WHEN** the date is before today in Tallinn, or is not a date
- **THEN** it is ignored

#### Scenario: No date
- **WHEN** no date is chosen
- **THEN** no availability labels or filter are shown

#### Scenario: Only free
- **WHEN** the filter is on
- **THEN** booked and unknown companies are left out, and the page says how many are unknown

### Requirement: Company page
The company page SHALL show availability for the coming weeks only for a company with calendar links, with the time of the
last sync and a note to confirm with the company. Others SHALL read "Saadavus pole teada".

#### Scenario: Not connected
- **WHEN** a company has no feed
- **THEN** the page says availability is not known

#### Scenario: No details leak
- **WHEN** a day is booked
- **THEN** the page shows only that it is booked

