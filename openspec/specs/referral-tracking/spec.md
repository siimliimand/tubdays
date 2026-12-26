# referral-tracking Specification

## Purpose
Count contact actions and company page views for the portal's lead statistics, without storing anything about the visitor. Implemented in `src/lib/referral/`, `src/components/contact/`, `src/app/go/` and `src/app/api/companies/`.
## Requirements
### Requirement: Tracked redirect
`/go/<slug>` SHALL redirect only to the destination stored for that public company and SHALL record one event.

#### Scenario: Website click
- **WHEN** `GET /go/acme?to=website&from=/rendifirma/acme`
- **THEN** it answers 302 to the company's website with the `utm` parameters, keeping its existing query, and records `website_click`

#### Scenario: Nothing to redirect to
- **WHEN** the company is unknown, hidden or removed, `to` is not allowed, or the field is empty
- **THEN** it answers 404 and records nothing

#### Scenario: No open redirect
- **WHEN** the request adds `url=https://evil.example`
- **THEN** it is ignored

#### Scenario: Crawler or HEAD
- **WHEN** a crawler follows the link, or the method is HEAD
- **THEN** nothing is recorded

### Requirement: Phone reveal
The phone number SHALL be returned only by a POST, which records `phone_reveal`.

#### Scenario: Reveal
- **WHEN** the visitor presses "Näita telefoninumbrit"
- **THEN** a `tel:` link appears and one event is recorded

#### Scenario: GET
- **WHEN** the endpoint is called with GET
- **THEN** it answers 405

### Requirement: Page views
A company page load SHALL record one `view`.

#### Scenario: One load
- **WHEN** the page is rendered and re-rendered in the browser
- **THEN** one `view` is recorded

### Requirement: No personal data
An event SHALL hold only company, type, page path, channel and time. No IP address, user agent, cookie or query string SHALL be stored or logged.

#### Scenario: Search referrer
- **WHEN** `from` is `/otsi?asukoht=Keila&lat=59.3`
- **THEN** the stored page is `/otsi`

#### Scenario: Hostile `from`
- **WHEN** `from` is `https://evil.example` or `//evil.example`
- **THEN** the stored page is `/`

### Requirement: Never in the way
A failure to record SHALL NOT fail the redirect or the reveal.

#### Scenario: Database write fails
- **WHEN** the insert throws
- **THEN** the visitor is still redirected

