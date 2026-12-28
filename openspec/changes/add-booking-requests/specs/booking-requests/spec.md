## ADDED Requirements

### Requirement: Requesting a booking
For a company with booking on, a customer SHALL be able to choose product, days, delivery or pick-up and extras, see the
exact price and the company's terms, and submit. A request SHALL hold a unit only after the customer confirms by email.

#### Scenario: Confirmed by email
- **WHEN** the customer uses the emailed button within an hour
- **THEN** a unit is held for 24 hours and the company is emailed

#### Scenario: Never confirmed
- **WHEN** the customer does not use it
- **THEN** nothing is held, the company hears nothing and the data is erased after 24 hours

#### Scenario: Link opened by a scanner
- **WHEN** the link is only opened
- **THEN** nothing changes

#### Scenario: Price changed meanwhile
- **WHEN** the company changes rates after the request
- **THEN** the booking keeps the price shown to the customer

### Requirement: No double booking
Two bookings, holds, blocks or imported busy times SHALL never overlap on a unit, buffers included.

#### Scenario: Race for the last tub
- **WHEN** two customers confirm requests for the last free unit at the same time
- **THEN** one is held and the other is told the dates were taken

#### Scenario: Back to back
- **WHEN** one blocked interval ends exactly when another starts
- **THEN** both are allowed

#### Scenario: Summer time change
- **WHEN** a rental spans 2027-03-28
- **THEN** buffers count as elapsed hours

### Requirement: Company decisions
A linked user SHALL be able to confirm or decline a request, cancel a confirmed booking with a reason, and enter a manual
booking. Every status change SHALL email the parties.

#### Scenario: Too late
- **WHEN** the company confirms after the hold expired
- **THEN** it is refused and the status stays `expired`

#### Scenario: Another company's booking
- **WHEN** a user acts on it
- **THEN** it is refused

#### Scenario: Customer cancels
- **WHEN** the customer uses the cancel button
- **THEN** the unit is freed and the company is emailed

### Requirement: Expiry and reminders
An unanswered request SHALL expire after 24 hours, with a reminder to the company after 8. The customer SHALL be
reminded two days before a confirmed rental.

#### Scenario: Answered
- **WHEN** the company confirms before the reminder
- **THEN** no reminder or expiry follows

#### Scenario: Workflow lost
- **WHEN** no workflow step runs
- **THEN** the unit is still free after the hold and the daily job sets `expired`

### Requirement: No competitors on own channels
Pages and emails of `widget`, `link` and `manual` bookings MUST NOT mention or link to other companies.

#### Scenario: Declined widget request
- **WHEN** a widget request is declined
- **THEN** the email offers contacting that company only

#### Scenario: Expired portal request
- **WHEN** a portal request expires
- **THEN** the email links to a search for the same dates and place

### Requirement: Personal data
Customer data SHALL be erased on the schedule in the design, and MUST NOT appear in logs, workflow payloads or referral
events. Mail outside production SHALL go only to the test recipient.

#### Scenario: Twelve months
- **WHEN** a completed rental ended over 12 months ago
- **THEN** name, email, phone, address and notes are gone and dates and price remain
