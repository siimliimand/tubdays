# location-search Specification

## Purpose
The `/otsi` results page and the ways to choose a location. Implemented in `src/app/otsi/`, `src/lib/search/` and `src/components/search/`.
## Requirements
### Requirement: Results for a location
`/otsi` SHALL list public companies in best-match order with distance, whether they deliver there, and price per the display rule, next to a map with the customer's point. The page SHALL be `noindex`.

#### Scenario: Shared link
- **WHEN** a results URL is opened on another device
- **THEN** the same location, filters and order are shown

#### Scenario: Bad parameters
- **WHEN** `lat`/`lng` are missing, not numbers or outside Estonia
- **THEN** they are ignored and all companies are listed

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

### Requirement: Choosing a location
The visitor SHALL be able to pick an address suggestion, a town, or their device location, each usable by keyboard.

#### Scenario: Geolocation refused
- **WHEN** the browser denies the location
- **THEN** the other two ways still work

#### Scenario: Privacy of the URL
- **WHEN** a street address is chosen
- **THEN** the URL holds the settlement and rounded coordinates, not the street

