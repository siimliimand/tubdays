# price-estimates Specification

## Purpose
Claimed companies confirm their day prices and extras; visitors see estimated totals on search results and company pages. Implemented in `src/lib/estimate/`, `src/components/estimate/`, `src/app/minu/[slug]/hinnad/` and `src/app/api/companies/[slug]/quote/`.
## Requirements
### Requirement: Entering confirmed prices
A claimed company that accepted the terms SHALL be able to enter, per active product, a weekday price and optionally
weekend, holiday and extra-day prices and a minimum of 1–14 days, and to list extras. Saving MUST require confirming
that the prices include every mandatory fee, and SHALL record today's date in Europe/Tallinn.

#### Scenario: First rate
- **WHEN** a company saves a weekday price of 90 € and ticks the confirmation
- **THEN** its price status is `confirmed` and its cards show "alates 90 €" as company-supplied

#### Scenario: Not confirmed
- **WHEN** the confirmation is not ticked
- **THEN** nothing is saved and the form says why

#### Scenario: Someone else's company
- **WHEN** a user posts rates for a company they are not linked to
- **THEN** the request is refused and nothing changes

#### Scenario: Last rate removed
- **WHEN** the only rate is removed and the company has no public price
- **THEN** its price status is `none`

### Requirement: Estimated total
The system SHALL show a total only when it includes rental, delivery or pick-up, and all mandatory extras, computed by
the pricing engine, with a breakdown and labelled "hinnanguline".

#### Scenario: Delivery
- **WHEN** rates are 90 € weekday, 50 € extra day, delivery is 1 € per km with 10 km free, and the customer is 25 km
  away and picks two days starting on a Monday
- **THEN** the estimate is 155 €, listing the two days and the delivery fee

#### Scenario: Unknown delivery fee
- **WHEN** the company has no delivery fee type and the customer asks for delivery
- **THEN** no total is shown, only the "from" price and that delivery must be asked for

#### Scenario: Outside the area
- **WHEN** the customer's point is outside the company's service area
- **THEN** no total is shown and the card says the company does not deliver there

#### Scenario: Minimum length
- **WHEN** the minimum is 2 days and one day is chosen
- **THEN** no total is shown and the minimum is stated

#### Scenario: Last day and DST
- **WHEN** the chosen days are 2027-10-30 to 2027-10-31, across the end of summer time
- **THEN** the estimate is for exactly two rental days

### Requirement: Stale confirmed prices
A rate confirmed more than 180 days ago SHALL NOT be used for a total or a "from" price.

#### Scenario: Boundary
- **WHEN** a rate was confirmed 180 days ago
- **THEN** it is used, and on day 181 it is not

#### Scenario: Confirmed again
- **WHEN** the company chooses "still correct"
- **THEN** its rates are dated today and shown again

### Requirement: No totals for others
An unclaimed company, or one whose claim was undone, SHALL never have a calculated total.

#### Scenario: Claim undone
- **WHEN** the admin undoes a claim of a company with rates
- **THEN** no total and no rate-based "from" price is shown

### Requirement: Calculator on the company page
The company page of a company with fresh rates SHALL offer a calculator for days, delivery or pick-up, and optional
extras. Invalid input MUST give a clear message rather than a price.

#### Scenario: Prefilled from search
- **WHEN** a visitor opens the company from a search with dates and a place
- **THEN** the calculator has them filled in

#### Scenario: Past date
- **WHEN** the quote is requested for a day before today in Europe/Tallinn
- **THEN** the response is an error and no price

#### Scenario: Unknown extra
- **WHEN** the request names an extra of another company
- **THEN** the response is an error and no price
