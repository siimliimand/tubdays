# inquiry-form Specification

## Purpose
Let a customer send one company a request from its page, delivered by email and counted as a lead, without the form being usable for spam. Implemented in `src/lib/inquiry/`, `src/components/inquiry/`, `src/lib/turnstile/`, `src/components/turnstile/` and `src/lib/email/recipient.ts`.
## Requirements
### Requirement: Form availability
The company page SHALL offer the inquiry form only for a public company with an email address that may be contacted. The
address SHALL NOT appear in the page source.

#### Scenario: No email
- **WHEN** the company has only a phone number
- **THEN** there is no form and a direct request to send is rejected

#### Scenario: Objected
- **WHEN** the company is marked do-not-contact
- **THEN** there is no form

### Requirement: Input rules
The form SHALL require a first and last date, place, name, email and consent to forward the data. The first date MUST NOT be
before today in Europe/Tallinn, and the last date MUST be on or after the first and at most 30 days after it. The message is
at most 2000 characters; phone, product and number of people are optional.

#### Scenario: Today around midnight
- **WHEN** it is 2027-06-22 22:30 UTC, which is 23 June in Tallinn, and the first date is 2027-06-22
- **THEN** the date is rejected

#### Scenario: Single day
- **WHEN** the first and last date are the same
- **THEN** it is accepted

#### Scenario: Invalid input
- **WHEN** a field is missing or wrong
- **THEN** each error is shown at its field, what was typed is kept, and nothing is stored or sent

### Requirement: Delivery
A valid inquiry SHALL be stored, emailed to the company with the customer as reply address, and confirmed to the customer.
An `inquiry` referral event without personal data SHALL be recorded when it was delivered to the company.

#### Scenario: Sent
- **WHEN** a valid inquiry is submitted in production
- **THEN** two emails go out, one event is recorded and the page says it was sent

#### Scenario: Send fails
- **WHEN** the email service rejects the company email
- **THEN** the inquiry is kept as `failed`, no event or confirmation is sent, and the customer is told to call

#### Scenario: Confirmation content
- **WHEN** the message contains a link
- **THEN** the confirmation email does not contain it

### Requirement: No real recipients outside production
Outside production the system MUST NOT email a company or customer; mail SHALL go to the test recipient or nowhere.

#### Scenario: Staging
- **WHEN** an inquiry is submitted on staging with a test recipient set
- **THEN** both emails go to the test recipient

### Requirement: Abuse limits
Every submission SHALL pass the Turnstile check and a rate limit before anything is stored or sent.

#### Scenario: Missing token
- **WHEN** a submission has no valid Turnstile token
- **THEN** it is rejected

#### Scenario: Too many
- **WHEN** one address submits a sixth time within a minute
- **THEN** it is rejected with a message to try later

