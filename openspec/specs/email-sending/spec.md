# email-sending Specification

## Purpose
Sending transactional email through one interface over Cloudflare Email Service. Implemented in `src/lib/email/`.
## Requirements
### Requirement: Single email interface
All transactional email SHALL be sent through one `sendEmail({ to, subject, text, html?, replyTo?, tag })` function, so the provider can be replaced without changing callers.

#### Scenario: Send through Cloudflare
- **WHEN** `sendEmail` is called in a deployed environment
- **THEN** the message is sent with the Cloudflare Email Service `send_email` binding from the configured sender address

#### Scenario: Local development
- **WHEN** `sendEmail` is called during local development
- **THEN** the message is printed to the console and is not delivered

### Requirement: Plain text always included
Every email SHALL include a plain-text body; HTML is optional.

#### Scenario: Missing text body
- **WHEN** `sendEmail` is called without `text`
- **THEN** it throws a validation error before calling the provider

### Requirement: Failures are reported, not swallowed
`sendEmail` SHALL return a result with `ok` and a provider message id, or throw a typed error that names the reason, so callers (later, Queues consumers) can retry.

#### Scenario: Provider rejects message
- **WHEN** the binding rejects the message
- **THEN** `sendEmail` throws an `EmailSendError` containing the provider's reason and the `tag`

### Requirement: Separate sender subdomains
Transactional mail SHALL be sent from a dedicated subdomain (e.g. `mail.<domain>`). Outreach mail, when added later, SHALL use a different sender identity.

#### Scenario: Sender configuration
- **WHEN** the sender is configured
- **THEN** it comes from an environment variable that defaults to the transactional subdomain address

