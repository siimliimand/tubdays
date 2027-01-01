## ADDED Requirements

### Requirement: Home page shows search and the map
The home page SHALL open with one search for place, dates and product type, next to a map of all public companies. Links to
places SHALL follow below, grouped by region. The search SHALL work before the map has loaded and without it.

#### Scenario: Phone
- **WHEN** the home page is opened at 390 px width
- **THEN** the whole search comes before the map

#### Scenario: Map fails
- **WHEN** the map tiles cannot be loaded
- **THEN** the search and the links to places still work

#### Scenario: Same treatment
- **WHEN** the map shows companies
- **THEN** every marker looks the same, apart from its price

### Requirement: Main action stays in reach
On a phone the company page SHALL keep its price and main action visible while scrolling. The action SHALL be booking when the
company takes bookings, otherwise contact. The price SHALL follow the price display rule.

#### Scenario: Booking open, dates known
- **WHEN** the visitor arrives with dates and place for a company with confirmed rates
- **THEN** the bar shows the total and "Broneeri"

#### Scenario: Unclaimed company
- **WHEN** the company is unclaimed with a public price
- **THEN** the bar shows "alates X €" and a contact action, with no total

#### Scenario: End of the page
- **WHEN** the visitor scrolls to the end
- **THEN** the bar covers no content
