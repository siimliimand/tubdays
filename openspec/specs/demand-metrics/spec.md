# demand-metrics Specification

## Purpose
Anonymous daily counts of searches, result clicks by availability and companies, and the weekly report the gates are judged by. Implemented in `src/lib/metrics/`, `src/components/metrics/`, `src/app/api/metrics/` and `src/app/admin/metrics/`.
## Requirements
### Requirement: Search counts
The system SHALL count searches per day in Europe/Tallinn by whether they have a date and a place.

#### Scenario: Dated search
- **WHEN** a visitor searches near a town for two days
- **THEN** one dated, located search is counted

#### Scenario: Same search re-rendered
- **WHEN** the visitor only changes the sort order
- **THEN** no further search is counted

#### Scenario: Day boundary
- **WHEN** a search happens at 23:30 UTC on 30 June
- **THEN** it counts for 1 July

### Requirement: Clicks by availability
For searches with a date the system SHALL count results shown and clicked as `free`, `booked` or `unknown`.

#### Scenario: Click on a free result
- **WHEN** a visitor opens a company shown as free
- **THEN** one `free` click is counted

#### Scenario: No date
- **WHEN** a search has no date
- **THEN** no shown or click counts are recorded

### Requirement: Anonymous and bounded
Counters MUST NOT hold anything that identifies a visitor, company, place or searched date. The endpoint SHALL refuse
unknown fields, foreign origins and too many requests, and SHALL ignore crawlers.

#### Scenario: Extra field
- **WHEN** a request includes a company slug
- **THEN** it is refused and nothing is counted

#### Scenario: Too many
- **WHEN** one client sends more than the limit in a minute
- **THEN** further requests are refused

#### Scenario: Counting fails
- **WHEN** the database write fails
- **THEN** the visitor's search and navigation are unaffected

### Requirement: Gate report
The admin SHALL show weekly searches, click rate per availability and company counts for the last 12 weeks.

#### Scenario: No data
- **WHEN** nothing has been counted
- **THEN** the page shows zeros

#### Scenario: Small sample
- **WHEN** fewer than 100 results of a kind were shown
- **THEN** its click rate is marked indicative
