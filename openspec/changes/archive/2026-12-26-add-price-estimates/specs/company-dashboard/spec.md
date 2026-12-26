## MODIFIED Requirements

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
