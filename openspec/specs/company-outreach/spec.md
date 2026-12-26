# company-outreach Specification

## Purpose
Invite each unclaimed company to claim its page with one personal email at a time, which the company can stop for good. Implemented in `src/lib/outreach/`, `src/components/outreach/`, `src/app/admin/outreach/` and `src/app/loobu/`.
## Requirements
### Requirement: One-to-one invitation
The admin SHALL be able to preview and send an invitation to one company, containing its page, the claim link, how to remove
the listing, the sender's identity and an opt-out link. A sent email SHALL set outreach to `emailed` with the date.

#### Scenario: Send
- **WHEN** the admin sends to an eligible company
- **THEN** one email goes from the outreach address and the log is updated

#### Scenario: Send fails
- **WHEN** the email service rejects it
- **THEN** the status is unchanged and the admin sees the failure

#### Scenario: Not the admin
- **WHEN** the send action is posted without a valid Access token outside local development
- **THEN** nothing is sent

### Requirement: Eligibility
The system MUST refuse to send to a company that is not public and unclaimed, has no email, is marked do-not-contact, is a
`FIE`, or was emailed within 30 days.

#### Scenario: Sole trader
- **WHEN** the type is `FIE`
- **THEN** no send button is offered and a direct request is refused

#### Scenario: Unknown type
- **WHEN** the type is `unknown` and the admin has not confirmed it is not a sole trader
- **THEN** nothing is sent

#### Scenario: Twice
- **WHEN** send is pressed twice
- **THEN** one email is sent

### Requirement: Opt-out
The opt-out link SHALL mark the company do-not-contact after the reader confirms, without login.

#### Scenario: Scanner
- **WHEN** the link is only fetched
- **THEN** nothing changes

#### Scenario: Altered link
- **WHEN** the signature does not match
- **THEN** it answers not found

