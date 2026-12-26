# ranking Specification

## Purpose
The neutral default ordering of companies and its publication on `/kuidas-jarjestame`. Implemented in `src/lib/directory/rank.ts`.
## Requirements
### Requirement: Neutral best match
`rankCompanies` SHALL order by: delivers to the point, distance, verified, completeness, availability known, slug. It SHALL be deterministic and SHALL NOT depend on any company's identity or on whether it is free.

#### Scenario: Delivery beats distance
- **WHEN** company A is 5 km away but doesn't deliver there and company B is 40 km away and does
- **THEN** B is first

#### Scenario: No location
- **WHEN** no point is given
- **THEN** verified companies come first, then more complete ones, then those with known availability, then by slug

#### Scenario: Input order
- **WHEN** the same companies are passed in a different order
- **THEN** the result is the same

### Requirement: Published parameters
`/kuidas-jarjestame` SHALL state the same parameters in the same order, and that placement can't be bought.

#### Scenario: Page matches the code
- **WHEN** a visitor opens the page
- **THEN** it lists delivery, distance, verified data, completeness and availability known in that order

