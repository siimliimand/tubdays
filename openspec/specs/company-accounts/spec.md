# company-accounts Specification

## Purpose
Passwordless access for rental companies: emailed login links, sessions, the access check on every company page and action, and clean-up of expired credentials. Implemented in `src/lib/account/` and `src/app/sisene/`.
## Requirements
### Requirement: Login by emailed link
`/sisene` SHALL send a single-use link, valid 15 minutes, to an address that has an account, and SHALL answer the same way
when it has none. Requests SHALL pass Turnstile and a rate limit.

#### Scenario: Unknown address
- **WHEN** an address without an account is entered
- **THEN** the page shows the same message and no email is sent

#### Scenario: Link used twice
- **WHEN** a used or expired link is opened
- **THEN** no session is created

#### Scenario: Mail scanner
- **WHEN** the link is only fetched with GET
- **THEN** it stays usable

### Requirement: Sessions
A session SHALL last at most 30 days, SHALL end on logout, and only a hash of its token SHALL be stored.

#### Scenario: Logout
- **WHEN** the user logs out and the old cookie is sent again
- **THEN** it is refused

#### Scenario: Expiry
- **WHEN** a session is older than 30 days
- **THEN** the user is sent to `/sisene`, and the daily job deletes it

### Requirement: Access only to own company
Every dashboard page and action MUST verify on the server that the session's user is linked to the company it reads or
changes.

#### Scenario: Another company
- **WHEN** a logged-in user posts a change for a company they are not linked to
- **THEN** it is refused and nothing changes

