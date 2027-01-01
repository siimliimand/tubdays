## ADDED Requirements

### Requirement: One field for the place
The search SHALL have a single place field whose list offers the device location, matching towns and address suggestions.

#### Scenario: Town without the address service
- **WHEN** In-ADS does not answer and the visitor types "Tar"
- **THEN** Tartu is offered and can be chosen

#### Scenario: Device location
- **WHEN** the visitor opens the empty field and chooses "Kasuta minu asukohta"
- **THEN** the browser asks for permission, and only then

#### Scenario: Keyboard
- **WHEN** the visitor uses the arrow keys and Enter
- **THEN** every entry of the list can be chosen

### Requirement: Results first on a phone
At phone width `/otsi` SHALL show the place, the dates, the map and the first results before any filter. Filters and sorting
SHALL open from buttons that say how many are in use.

#### Scenario: First screen
- **WHEN** results are opened at 390 × 844 px
- **THEN** at least one company is visible without scrolling

#### Scenario: Filters in use
- **WHEN** two filters are on
- **THEN** the button reads "Filtrid (2)"

#### Scenario: Without JavaScript
- **WHEN** scripts do not run
- **THEN** the filters can still be opened and applied
