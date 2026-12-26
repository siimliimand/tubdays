# database-backups Specification

## Purpose
Keep a daily copy of the database outside D1 that is proven to restore. Implemented in `worker/`, `src/lib/backup/` and `scripts/backup/`; the procedure is in `docs/setup.md`, "Backups".
## Requirements
### Requirement: Daily export
The system SHALL export every application table to a gzip SQL file in the private backup bucket once a day, under
`d1/<environment>/<UTC timestamp>.sql.gz`.

#### Scenario: Scheduled run
- **WHEN** the daily cron runs on 2027-03-28 at 01:00 UTC, the day Estonia changes to summer time
- **THEN** one object is written and its name carries the UTC time

#### Scenario: New table
- **WHEN** a migration adds a table
- **THEN** the next export contains it without a code change

#### Scenario: Login secrets
- **WHEN** an export is written
- **THEN** it has no rows from `session` or `login_token`

#### Scenario: Not public
- **WHEN** a backup's key is requested through any route of the site
- **THEN** it answers 404

### Requirement: Retention
The system SHALL delete backups older than 90 days, and MUST always keep the newest 7.

#### Scenario: Old backup
- **WHEN** there are 100 daily backups
- **THEN** those older than 90 days are deleted

#### Scenario: Long outage
- **WHEN** every backup is older than 90 days
- **THEN** the newest 7 remain

### Requirement: Failures are visible
A failed export SHALL be logged and, when `ALERT_EMAIL` is set, emailed. It SHALL NOT delete older backups or stop other
daily jobs.

#### Scenario: Bucket write fails
- **WHEN** writing to R2 throws
- **THEN** one alert is sent, nothing is deleted and the next job still runs

### Requirement: Restore is proven
A documented script SHALL load a backup into an empty, migrated database.

#### Scenario: Round trip
- **WHEN** a database with companies, products, prices and events is exported and restored into an empty one
- **THEN** every table holds the same rows, including text with quotes, newlines and Estonian letters, and `NULL` values
