## ADDED Requirements

### Requirement: Booking page
Each company with booking on SHALL have a page at `/broneeri/<slug>` showing only that company, excluded from search
engines. Its bookings SHALL have channel `link`.

#### Scenario: No competitors
- **WHEN** the page is shown, including its errors and empty states
- **THEN** it has no search, other company or link to one

#### Scenario: Booking off
- **WHEN** booking is off
- **THEN** the page offers the company's own contacts

#### Scenario: Hidden or unknown company
- **WHEN** the company is hidden, removed or does not exist
- **THEN** the page is not found

### Requirement: Embeddable widget
The system SHALL offer a script and an iframe snippet showing the booking on another website, with channel `widget`, no
cookies and a height that follows the content.

#### Scenario: Height
- **WHEN** the content grows
- **THEN** the frame grows without an inner scrollbar

#### Scenario: Foreign message
- **WHEN** another origin posts a height message
- **THEN** it is ignored

#### Scenario: Bad colour
- **WHEN** the colour is not `#rrggbb`
- **THEN** the default is used

### Requirement: Framing
Only the widget pages SHALL be embeddable by other sites.

#### Scenario: Dashboard
- **WHEN** another site frames `/minu` or `/admin`
- **THEN** the browser refuses to show it

### Requirement: Sharing
The dashboard SHALL give a linked user the booking link and both snippets to copy.

#### Scenario: Not yet on
- **WHEN** booking is off
- **THEN** the page says they will work once it is on
