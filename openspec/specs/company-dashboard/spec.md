# company-dashboard Specification

## Purpose
What a linked company can change and see on a phone: page details, prices and their source label, removal requests, completeness and view and click counts. Implemented in `src/lib/account/`, `src/components/account/` and `src/app/minu/`.
## Requirements
### Requirement: Edit the page
A linked user SHALL be able to edit description, contacts, products, "from" prices, service area and delivery, with the same
validation rules as the admin. Changes SHALL show on public pages at once and be recorded with the user and previous values.

#### Scenario: Change contacts
- **WHEN** the public email is changed
- **THEN** the company page and later inquiries use it, and the login email is unchanged

#### Scenario: Status and location
- **WHEN** a request adds fields for status, slug or coordinates
- **THEN** they are ignored

#### Scenario: Hidden by the admin
- **WHEN** the company is hidden or removed
- **THEN** the dashboard says so and nothing can be edited

#### Scenario: Later import
- **WHEN** the CSV import contains a claimed company
- **THEN** its data is not overwritten

### Requirement: Company-supplied prices
A price entered in the dashboard SHALL be stored with today's date in Europe/Tallinn and shown as supplied by the company,
under the existing display and staleness rules. A total SHALL be calculated only from rates the company confirmed as
complete.

#### Scenario: Label
- **WHEN** a company saves a "from" price of 80 € on 2027-04-10 and no rates
- **THEN** the page shows "alates 80 €" with "Ettevõtte esitatud" and that date, and no calculated total

#### Scenario: Still correct
- **WHEN** the user confirms prices older than 90 days
- **THEN** the checked date of prices and rates becomes today

#### Scenario: Hide prices
- **WHEN** the user removes all prices
- **THEN** rates and extras are removed too and the page asks visitors to ask for the price

### Requirement: Removal request
The user SHALL be able to ask for the page to be removed; it SHALL appear in the admin queue and notify the admin.

#### Scenario: Request
- **WHEN** removal is requested
- **THEN** the page stays public until the admin acts, and the user is told so

### Requirement: Statistics and completeness
The dashboard SHALL show the company's own counts of views, website clicks, phone reveals, email clicks and inquiries for
the last 7, 30 and 90 days, and what is missing from its page.

#### Scenario: Only own numbers
- **WHEN** two companies have events
- **THEN** each dashboard counts only its own

#### Scenario: No activity
- **WHEN** there are no events
- **THEN** every count is 0

### Requirement: Private pages
Claim, login and dashboard pages SHALL be `noindex` and SHALL NOT be cached between users.

#### Scenario: Two users
- **WHEN** two users open `/minu` one after the other
- **THEN** neither sees the other's companies

