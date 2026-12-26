# company-reminders Specification

## Purpose
Tell a claimed company by email, once, that its page is about to lose or has lost information: old prices and calendars that cannot be read. Implemented in `src/lib/reminders/` (the job is `job.ts`).
## Requirements
### Requirement: Price reminders
The system SHALL email the linked users of a claimed company once when its oldest shown price reaches 150 days, and
once when it passes 180 days, stating the date and linking to the dashboard.

#### Scenario: Warning
- **WHEN** the oldest price is 150 days old today in Europe/Tallinn
- **THEN** one email names the day the price will be hidden

#### Scenario: Not repeated
- **WHEN** the job runs again the next day
- **THEN** no new warning is sent

#### Scenario: Confirmed
- **WHEN** the company confirms its prices and 150 days pass again
- **THEN** a new warning is sent

#### Scenario: Unclaimed
- **WHEN** an unclaimed company has a 200-day-old public price
- **THEN** nothing is sent

### Requirement: Calendar reminders
The system SHALL email once per failure when a claimed company's linked calendar has not been read successfully for
more than 24 hours. The email MUST NOT contain the calendar link.

#### Scenario: Broken link
- **WHEN** a feed's last success was 25 hours ago
- **THEN** one email names the calendar by its label

#### Scenario: Recovered and broken again
- **WHEN** the feed is read again and later fails for over 24 hours
- **THEN** one new email is sent

#### Scenario: Everything fails
- **WHEN** four feeds exist and none has been read in 24 hours
- **THEN** no company is emailed

### Requirement: Safe sending
Reminders SHALL go through the shared recipient rule, and a failed send MUST be retried by a later run.

#### Scenario: Staging
- **WHEN** the job runs outside production
- **THEN** mail goes only to the test recipient, or nowhere

#### Scenario: Send fails
- **WHEN** the email service rejects a message
- **THEN** the other companies are still processed and the next run tries that one again
