# company-claim Specification

## Purpose
Let a rental company take over its listed page, by a code sent to the listed email or by a manual check in the admin queue. Implemented in `src/lib/account/`, `src/app/noua/`, `src/app/firmade-tingimused/` and `src/app/admin/claims/`.
## Requirements
### Requirement: Claim with the listed email
The system SHALL let a visitor claim a public, unclaimed company with a code sent only to the email listed for it, after
they accept the company terms.

#### Scenario: Correct code
- **WHEN** the right code is entered within 15 minutes in the same browser
- **THEN** the company is `claimed`, its data is company-supplied, the user is logged in and linked, and the accepted terms
  version and time are stored

#### Scenario: Expired or guessed
- **WHEN** the code is older than 15 minutes, or has been entered wrongly 5 times
- **THEN** it is refused and a new one must be requested

#### Scenario: Daily cap
- **WHEN** a fourth code is requested for one company within 24 hours
- **THEN** none is sent

#### Scenario: Already claimed or not public
- **WHEN** the company is claimed, hidden or removed
- **THEN** no code is sent; a claimed company's page offers login and contact instead, and the others are not found

### Requirement: Manual claim
The system SHALL accept a claim request with a name and contact details, and only the admin SHALL approve or reject it.

#### Scenario: No listed email
- **WHEN** the company has no email
- **THEN** only the manual request is offered

#### Scenario: Approval
- **WHEN** the admin approves a request with an email address
- **THEN** that user is linked, the company becomes `claimed` and a login link is sent; the company terms are accepted at
  first login before anything can be edited

#### Scenario: Rejection
- **WHEN** the admin rejects a request
- **THEN** nothing about the company changes

### Requirement: Undoing a claim
The admin SHALL be able to remove a user's link to a company, which ends their access at once.

#### Scenario: Wrong claimant
- **WHEN** the only link is removed
- **THEN** the next dashboard request is refused and the company is `unclaimed` again

