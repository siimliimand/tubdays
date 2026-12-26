# operator-summary Specification

## Purpose
Tell the operator once a day what needs attention, so that nobody has to read logs or admin pages to find out, and show on Mondays that the cron and the mail still work. Implemented in `src/lib/operator/` and the job runner in `worker/jobs.ts`; the recipient is set as in `docs/setup.md`, "Operator summary".
## Requirements
### Requirement: Job records
The system SHALL count runs and failures of every cron job per day in Europe/Tallinn and keep 90 days of them.

#### Scenario: Failure
- **WHEN** a job throws
- **THEN** its failure count rises, the error's name is kept, and the later jobs still run

#### Scenario: Recording fails
- **WHEN** the record cannot be written
- **THEN** the job itself still runs

### Requirement: Summary of what needs attention
The system SHALL send the operator one daily email when a job failed or did not run, a manual claim or removal request
is pending, an inquiry failed to send, or a calendar has not been read for over 24 hours.

#### Scenario: Failed backup
- **WHEN** the backup failed in today's run
- **THEN** the email names `database-backup`

#### Scenario: Stopped calendar job
- **WHEN** feeds exist and `calendar-sync` has not run for 26 hours
- **THEN** the email says so

#### Scenario: Waiting removal
- **WHEN** a removal request is three days old
- **THEN** the email counts it, states its age and links to `/admin/claims`

#### Scenario: Quiet weekday
- **WHEN** nothing needs attention on a Wednesday
- **THEN** no email is sent

### Requirement: Weekly heartbeat
On Mondays in Europe/Tallinn the email SHALL be sent even with nothing to report, with the week's counts.

#### Scenario: Quiet Monday
- **WHEN** nothing needs attention on a Monday
- **THEN** an email says all is well and gives the counts

### Requirement: No personal data
The email MUST NOT contain names, addresses, phone numbers or message texts.

#### Scenario: Pending claim
- **WHEN** a manual claim with a name and phone number is pending
- **THEN** the email contains only the count, age and admin link

#### Scenario: No recipient
- **WHEN** `OPERATOR_EMAIL` is not set
- **THEN** nothing is sent and the run does not fail
