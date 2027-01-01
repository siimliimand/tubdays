## ADDED Requirements

### Requirement: Sections
The dashboard SHALL have the sections overview, bookings, calendar and page, reachable from every dashboard page: a tab bar at
the bottom on phones, a side menu on wider screens. Settings SHALL be linked from the side menu and from the page section.
Existing dashboard addresses SHALL keep working.

#### Scenario: Link from an older email
- **WHEN** a company opens a dashboard link from an email sent before this change
- **THEN** it reaches the same function

#### Scenario: Booking not allowed yet
- **WHEN** the company is not in the booking pilot
- **THEN** bookings and calendar say so instead of showing empty lists

#### Scenario: Several companies
- **WHEN** the user is linked to two companies
- **THEN** they can switch from any dashboard page

#### Scenario: Terms not accepted
- **WHEN** the user has not accepted the company terms
- **THEN** every section leads to accepting them first

### Requirement: What needs an answer comes first
The overview SHALL show, in this order: calendar clashes, requests waiting for an answer with their deadline, outdated prices,
the next confirmed bookings, statistics and what is missing from the page. A request SHALL be answerable there.

#### Scenario: Request waiting
- **WHEN** a request is held until 2 January 14:20
- **THEN** the overview shows it first, with that time and the confirm and decline buttons

#### Scenario: Nothing waiting
- **WHEN** there are no requests, clashes or outdated prices
- **THEN** the overview starts with the next bookings and shows no empty headings

#### Scenario: Answered in another tab
- **WHEN** the company confirms a request that was already declined
- **THEN** nothing changes and the page says so

### Requirement: Calendar says what takes a day
The calendar SHALL tell booked, waiting, blocked and imported busy days apart, each with a text label.

#### Scenario: Waiting request
- **WHEN** a request holds 23 January
- **THEN** that day is marked as waiting, not as booked
