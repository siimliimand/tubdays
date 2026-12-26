# calendar-feeds Specification

## Purpose
Companies linking their own calendars, and how the portal reads and keeps them. Implemented in `src/lib/calendar/`.
## Requirements
### Requirement: Manage calendar links
A linked user who accepted the company terms SHALL be able to add, edit and remove up to 10 calendar links for their
company, each with a label, optional product type and filters. A new link SHALL be read at once.

#### Scenario: Not a calendar
- **WHEN** the link returns a web page
- **THEN** it is not saved and the user is told why

#### Scenario: Another company
- **WHEN** a user posts a change to a feed of a company they are not linked to
- **THEN** it is refused

#### Scenario: Removed
- **WHEN** a feed is removed
- **THEN** its link and busy times are deleted

### Requirement: Secret links
The system MUST store a calendar link encrypted and MUST NOT log it, show it in full again or store event titles.

#### Scenario: Database export
- **WHEN** a backup is read
- **THEN** it contains no calendar link in plain text

### Requirement: Scheduled sync
Every 15 minutes the system SHALL read up to 20 feeds, least recently attempted first. A failure SHALL keep the earlier busy
times, record the error and not stop the other feeds.

#### Scenario: One bad feed
- **WHEN** one of three feeds times out
- **THEN** the other two are updated

#### Scenario: Unchanged feed
- **WHEN** the server answers "not modified"
- **THEN** the intervals stay and the sync counts as successful

#### Scenario: Hidden company
- **WHEN** a company is hidden, removed or no longer claimed
- **THEN** its feeds are not read and its availability is not shown

### Requirement: Adoption report
`/admin/calendars` SHALL show, behind the admin check, how many claimed companies have a working calendar, and list failing
feeds by company without their links.

#### Scenario: None connected
- **WHEN** no company has a feed
- **THEN** the report shows zero

