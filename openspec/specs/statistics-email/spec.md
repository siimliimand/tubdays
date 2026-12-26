# statistics-email Specification

## Purpose
Show the users of a claimed company once a month what its page brought, in an email each of them can turn off. Implemented in `src/lib/outreach/` (the job is `stats-job.ts`) and `src/components/outreach/`.
## Requirements
### Requirement: Monthly statistics
Once per calendar month the system SHALL email each linked user who has accepted the terms the previous month's views,
website clicks, phone reveals, email clicks and inquiries for their company, with a dashboard link. Months are
Europe/Tallinn.

#### Scenario: Month boundary
- **WHEN** a view happened at 2027-05-31 22:30 UTC, which is 1 June in Tallinn
- **THEN** it counts in June

#### Scenario: Run repeated
- **WHEN** the job runs again for the same month
- **THEN** nothing is sent twice

#### Scenario: Catch-up
- **WHEN** sending failed on the 1st
- **THEN** it is tried again on later days up to the 7th

#### Scenario: Nothing to report
- **WHEN** every count is zero, or the company is hidden, removed or unclaimed
- **THEN** no email is sent

### Requirement: Turning it off
Each email SHALL carry an off link, and the dashboard SHALL have the same switch. It SHALL affect only this email, for this
user and company.

#### Scenario: Off
- **WHEN** a user turns it off
- **THEN** login links and inquiries still arrive

### Requirement: No real recipients outside production
Invitations and statistics outside production MUST go to the test recipient or nowhere.

#### Scenario: Staging
- **WHEN** the job runs on staging without a test recipient
- **THEN** no email is sent

