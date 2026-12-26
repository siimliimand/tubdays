## MODIFIED Requirements

### Requirement: Filters and sorting
The page SHALL filter by product type, "delivers to me" and self pick-up, and sort by best match, price or distance.
The price sort SHALL compare "from" prices for every company, never an estimated total.

#### Scenario: Price sort
- **WHEN** sorting by price and some companies have no price
- **THEN** those come last, marked "Hind küsi ettevõttelt"

#### Scenario: Estimate does not move a company
- **WHEN** company A is "alates 80 €" with an estimate of 160 € and company B is "alates 100 €" without one
- **THEN** A sorts before B

#### Scenario: Nothing matches
- **WHEN** filters leave no companies
- **THEN** the page says so and offers to clear them
