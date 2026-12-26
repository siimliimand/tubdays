# admin-reports Specification

## Purpose
Owner reports on data freshness and referral counts under `/admin`.
## Requirements
### Requirement: Data freshness
The admin SHALL list public prices checked more than 90 days ago and mark those over 180 days as no longer shown.

#### Scenario: Old price
- **WHEN** a price was checked 200 days ago
- **THEN** it is listed and marked hidden from visitors

### Requirement: Referral counts
The admin SHALL show event counts per company and type for the last 7, 30 and 90 days, labelled indicative.

#### Scenario: No events
- **WHEN** there are no events
- **THEN** the report shows zero rather than failing

